"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PaymentMethod, Prisma } from "../../../generated/prisma/client";
import { saleCheckoutSchema, saleReversalSchema } from "@/schemas";
import { getSession } from "@/lib/auth";
import { postJournalEntry } from "@/lib/accounting/post-journal-entry";
import {
  claimIdempotencyKey,
  completeIdempotencyKey,
  findIdempotencyReplay,
  isUniqueConstraintError,
} from "@/lib/accounting/idempotency";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { requestKeySchema } from "@/schemas/common";
import {
  isPaymentMethodEnabled,
  PAYMENT_METHOD_ACCOUNT_CODES,
  PAYMENT_METHOD_LABELS,
  SYSTEM_SETTINGS_SELECT,
} from "@/lib/settings/system-settings";
import type { FormActionState } from "@/lib/form-action-state";

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function completeSale(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  let items: unknown;

  try {
    items = JSON.parse(getText(formData, "items"));
  } catch {
    return { error: true, message: "Sale items are invalid. Please try again." };
  }

  const parsed = saleCheckoutSchema.safeParse({
    items,
    amountReceived: getText(formData, "amountReceived"),
    paymentMethod: getText(formData, "paymentMethod"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));

  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page before retrying this sale."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid sale.",
    };
  }

  const requestedQuantities = new Map<string, Prisma.Decimal>();
  for (const item of parsed.data.items) {
    const quantity = new Prisma.Decimal(item.quantity);
    requestedQuantities.set(
      item.productId,
      (requestedQuantities.get(item.productId) ?? new Prisma.Decimal(0)).plus(
        quantity
      )
    );
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const previousRequest = await tx.idempotencyRequest.findUnique({
          where: { requestKey: requestKey.data },
          select: { operation: true, sourceId: true },
        });
        if (previousRequest) {
          if (previousRequest.operation !== "POS_CHECKOUT" || !previousRequest.sourceId) {
            return { error: true, message: "This request key was already used for another operation." };
          }
          const priorSale = await tx.sale.findUnique({
            where: { id: previousRequest.sourceId },
            select: { receiptNumber: true },
          });
          return {
            error: false,
            message: `Sale ${priorSale?.receiptNumber ?? ""} was already completed.`,
          };
        }
        const paymentSettings = await tx.businessSettings.findUniqueOrThrow({
          where: { id: "default" },
          select: SYSTEM_SETTINGS_SELECT,
        });
        if (!isPaymentMethodEnabled(paymentSettings, parsed.data.paymentMethod)) {
          return {
            error: true,
            message: `Payment method ${parsed.data.paymentMethod} is disabled in Settings.`,
          };
        }

        const cashSession =
          parsed.data.paymentMethod === PaymentMethod.CASH
            ? await tx.cashSession.findFirst({
                where: { status: "OPEN" },
                orderBy: { openedAt: "desc" },
                select: { id: true },
              })
            : null;
        if (parsed.data.paymentMethod === PaymentMethod.CASH && !cashSession) {
          return {
            error: true,
            message: "Open a cash session before completing a sale.",
          };
        }

        const products = await tx.product.findMany({
          where: { id: { in: [...requestedQuantities.keys()] }, isActive: true },
          select: {
            id: true,
            name: true,
            size: true,
            sellingPrice: true,
            inventoryItem: {
              select: {
                id: true,
                type: true,
                currentStock: true,
                averageUnitCost: true,
                isActive: true,
              },
            },
          },
        });
        if (products.length !== requestedQuantities.size) {
          return {
            error: true,
            message: "Some selected products are no longer available.",
          };
        }

        const productsById = new Map(products.map((product) => [product.id, product]));
        const lines = [...requestedQuantities].map(([productId, quantity]) => {
          const product = productsById.get(productId);
          if (
            !product ||
            !product.inventoryItem?.isActive ||
            product.inventoryItem.type !== "FINISHED_GOOD"
          ) {
            return null;
          }

          const inventoryItem = product.inventoryItem;
          const lineTotal = product.sellingPrice
            .times(quantity)
            .toDecimalPlaces(2);
          const lineCogs = inventoryItem.averageUnitCost
            .times(quantity)
            .toDecimalPlaces(2);

          return {
            product,
            inventoryItem,
            quantity,
            balanceAfter: inventoryItem.currentStock.minus(quantity),
            lineTotal,
            lineCogs,
          };
        });

        if (lines.some((line) => line === null)) {
          return {
            error: true,
            message: "Each product must have an active finished-goods stock item.",
          };
        }

        const validLines = lines.filter((line) => line !== null);
        const outOfStockLine = validLines.find((line) =>
          line.balanceAfter.isNegative()
        );
        if (outOfStockLine) {
          return {
            error: true,
            message: `Not enough stock for ${outOfStockLine.product.name}.`,
          };
        }

        const subtotalAmount = validLines.reduce(
          (total, line) => total.plus(line.lineTotal),
          new Prisma.Decimal(0)
        );
        const totalCogs = validLines.reduce(
          (total, line) => total.plus(line.lineCogs),
          new Prisma.Decimal(0)
        );
        const amountReceived = new Prisma.Decimal(parsed.data.amountReceived);

        if (
          parsed.data.paymentMethod === PaymentMethod.CASH &&
          amountReceived.lessThan(subtotalAmount)
        ) {
          return {
            error: true,
            message: "Cash received must cover the sale total.",
          };
        }
        if (
          parsed.data.paymentMethod !== PaymentMethod.CASH &&
          !amountReceived.equals(subtotalAmount)
        ) {
          return {
            error: true,
            message: `${PAYMENT_METHOD_LABELS[parsed.data.paymentMethod]} payments must equal the sale total.`,
          };
        }

        await claimIdempotencyKey(tx, requestKey.data, "POS_CHECKOUT");

        const settings = await tx.businessSettings.upsert({
          where: { id: "default" },
          create: { id: "default", receiptCounter: 1 },
          update: { receiptCounter: { increment: 1 } },
          select: { receiptPrefix: true, receiptCounter: true },
        });
        const receiptNumber = `${settings.receiptPrefix}-${String(
          settings.receiptCounter
        ).padStart(6, "0")}`;

        const sale = await tx.sale.create({
          data: {
            receiptNumber,
            subtotalAmount,
            totalAmount: subtotalAmount,
            totalCogs,
            cashSessionId: cashSession?.id ?? null,
            createdById: session.userId,
            items: {
              create: validLines.map((line) => ({
                productId: line.product.id,
                productName: line.product.name,
                productSize: line.product.size,
                quantity: line.quantity,
                unitPrice: line.product.sellingPrice,
                unitCost: line.inventoryItem.averageUnitCost,
                lineTotal: line.lineTotal,
                lineCogs: line.lineCogs,
              })),
            },
            payments: {
              create: {
                method: parsed.data.paymentMethod,
                amountDue: subtotalAmount,
                amountReceived,
                changeDue:
                  parsed.data.paymentMethod === PaymentMethod.CASH
                    ? amountReceived.minus(subtotalAmount)
                    : new Prisma.Decimal(0),
              },
            },
          },
          select: { id: true },
        });

        for (const line of validLines) {
          await tx.inventoryItem.update({
            where: { id: line.inventoryItem.id },
            data: { currentStock: line.balanceAfter },
          });
          await tx.stockMovement.create({
            data: {
              inventoryItemId: line.inventoryItem.id,
              type: "SALE_DEDUCTION",
              quantityChange: line.quantity.negated(),
              balanceAfter: line.balanceAfter,
              unitCost: line.inventoryItem.averageUnitCost,
              totalCost: line.lineCogs,
              referenceType: "SALE",
              referenceId: sale.id,
              createdById: session.userId,
            },
          });
        }

        if (cashSession) {
          await tx.cashMovement.create({
            data: {
              cashSessionId: cashSession.id,
              type: "SALE_IN",
              amount: subtotalAmount,
              description: `Cash sale ${receiptNumber}`,
              referenceType: "SALE",
              referenceId: sale.id,
              createdById: session.userId,
            },
          });
          await tx.cashSession.update({
            where: { id: cashSession.id },
            data: { expectedClosingCash: { increment: subtotalAmount } },
          });
        }

        const saleJournalEntryId = await postJournalEntry(tx, {
          description: `${PAYMENT_METHOD_LABELS[parsed.data.paymentMethod]} sale ${receiptNumber}`,
          sourceType: "SALE",
          sourceId: sale.id,
          idempotencyKey: `sale:${sale.id}:revenue`,
          createdById: session.userId,
          lines: [
            {
              accountCode: PAYMENT_METHOD_ACCOUNT_CODES[parsed.data.paymentMethod],
              debit: subtotalAmount,
              credit: new Prisma.Decimal(0),
            },
            {
              accountCode: "4000",
              debit: new Prisma.Decimal(0),
              credit: subtotalAmount,
            },
          ],
        });
        const cogsJournalEntryId = totalCogs.greaterThan(0)
          ? await postJournalEntry(tx, {
              description: `Cost of goods sold for ${receiptNumber}`,
              sourceType: "SALE_COGS",
              sourceId: sale.id,
              idempotencyKey: `sale:${sale.id}:cogs`,
              createdById: session.userId,
              lines: [
                {
                  accountCode: "5000",
                  debit: totalCogs,
                  credit: new Prisma.Decimal(0),
                },
                {
                  accountCode: "1200",
                  debit: new Prisma.Decimal(0),
                  credit: totalCogs,
                },
              ],
            })
          : null;
        await tx.sale.update({
          where: { id: sale.id },
          data: { saleJournalEntryId, cogsJournalEntryId },
        });
        await writeAuditLog(tx, { userId: session.userId, action: "SALE_COMPLETED", entityType: "Sale", entityId: sale.id, details: { receiptNumber, totalAmount: subtotalAmount.toString(), paymentMethod: parsed.data.paymentMethod, itemCount: lines.length } });
        await completeIdempotencyKey(tx, requestKey.data, sale.id);

        return {
          error: false,
          message:
            parsed.data.paymentMethod === PaymentMethod.CASH
              ? `Sale ${receiptNumber} completed. Change: ${amountReceived
                  .minus(subtotalAmount)
                  .toFixed(2)} UGX.`
              : `Sale ${receiptNumber} completed via ${PAYMENT_METHOD_LABELS[parsed.data.paymentMethod]}.`,
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "POS_CHECKOUT");
      if (replay) {
        const priorSale = await prisma.sale.findUnique({
          where: { id: replay.sourceId },
          select: { receiptNumber: true },
        });
        result = { error: false, message: `Sale ${priorSale?.receiptNumber ?? ""} was already completed.` };
      } else throw error;
    } else if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        error: true,
        message: "Stock or cash changed during checkout. Refresh and try again.",
      };
    } else throw error;
  }

  if (!result.error) {
    revalidatePath("/pos");
    revalidatePath("/cash");
    revalidatePath("/inventory");
    revalidatePath("/dashboard");
  }
  return result;
}

export async function reverseSale(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = saleReversalSchema.safeParse({
    saleId: getText(formData, "saleId"),
    reason: getText(formData, "reason"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));
  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page before retrying the reversal."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid reversal request.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(async (tx) => {
      const previousRequest = await tx.idempotencyRequest.findUnique({
        where: { requestKey: requestKey.data },
        select: { operation: true, sourceId: true },
      });
      if (previousRequest) {
        if (previousRequest.operation !== "SALE_REVERSAL" || previousRequest.sourceId !== parsed.data.saleId) {
          return { error: true, message: "This request key was already used for another operation." };
        }
        return { error: false, message: "Sale reversal was already recorded." };
      }

      const owner = await tx.user.findFirst({
        where: { id: session.userId, role: "OWNER", isActive: true },
        select: { id: true },
      });
      if (!owner) {
        return { error: true, message: "Only an active owner can reverse a sale." };
      }

      const sale = await tx.sale.findUnique({
        where: { id: parsed.data.saleId },
        include: {
          items: true,
          payments: true,
          saleJournalEntry: { include: { lines: { include: { account: true } } } },
          cogsJournalEntry: { include: { lines: { include: { account: true } } } },
        },
      });
      if (!sale || sale.status !== "COMPLETED") {
        return { error: true, message: "Only a completed sale can be reversed." };
      }
      if (!sale.saleJournalEntry || sale.saleJournalEntry.status !== "POSTED") {
        return { error: true, message: "The sale does not have a posted revenue journal to reverse." };
      }
      if (sale.totalCogs.greaterThan(0) && (!sale.cogsJournalEntry || sale.cogsJournalEntry.status !== "POSTED")) {
        return { error: true, message: "The sale does not have a posted COGS journal to reverse." };
      }
      const payment = sale.payments[0];
      if (!payment) return { error: true, message: "The sale has no payment record." };

      const cashSession = payment.method === PaymentMethod.CASH
        ? await tx.cashSession.findFirst({
            where: { status: "OPEN" },
            orderBy: { openedAt: "desc" },
            select: { id: true },
          })
        : null;
      if (payment.method === PaymentMethod.CASH && !cashSession) {
        return { error: true, message: "Open a cash session before refunding a cash sale." };
      }
      let cashBalance: Prisma.Decimal | null = null;
      if (cashSession) {
        const movementTotal = await tx.cashMovement.aggregate({
          where: { cashSessionId: cashSession.id },
          _sum: { amount: true },
        });
        cashBalance = movementTotal._sum.amount ?? new Prisma.Decimal(0);
        if (sale.totalAmount.greaterThan(cashBalance)) {
          return { error: true, message: "The open cash session does not have enough cash for this refund." };
        }
      }

      await claimIdempotencyKey(tx, requestKey.data, "SALE_REVERSAL");
      const grouped = new Map<string, Prisma.Decimal>();
      for (const item of sale.items) {
        grouped.set(item.productId, (grouped.get(item.productId) ?? new Prisma.Decimal(0)).plus(item.quantity));
      }
      for (const [productId, quantity] of grouped) {
        const inventory = await tx.inventoryItem.findUnique({
          where: { productId },
          select: { id: true, currentStock: true, averageUnitCost: true },
        });
        if (!inventory) throw new Error("Sale inventory item is missing; reversal was cancelled.");
        const restoredCost = sale.items
          .filter((item) => item.productId === productId)
          .reduce((sum, item) => sum.plus(item.lineCogs), new Prisma.Decimal(0));
        const restoredUnitCost = quantity.isZero()
          ? new Prisma.Decimal(0)
          : restoredCost.dividedBy(quantity).toDecimalPlaces(4);
        const stockAfter = inventory.currentStock.plus(quantity);
        const averageCostAfter = stockAfter.isZero()
          ? new Prisma.Decimal(0)
          : inventory.currentStock.times(inventory.averageUnitCost)
              .plus(restoredCost).dividedBy(stockAfter).toDecimalPlaces(4);
        await tx.inventoryItem.update({
          where: { id: inventory.id },
          data: { currentStock: stockAfter, averageUnitCost: averageCostAfter },
        });
        await tx.stockMovement.create({
          data: {
            inventoryItemId: inventory.id,
            type: "SALE_REVERSAL",
            quantityChange: quantity,
            balanceAfter: stockAfter,
            unitCost: restoredUnitCost,
            totalCost: restoredCost,
            referenceType: "SALE_REVERSAL",
            referenceId: sale.id,
            notes: parsed.data.reason,
            createdById: session.userId,
          },
        });
      }

      const reversalLines = (lines: typeof sale.saleJournalEntry.lines) => lines.map((line) => ({
        accountCode: line.account.code,
        debit: line.credit,
        credit: line.debit,
        memo: `Reversal: ${line.memo ?? line.account.name}`,
      }));
      const revenueReversalId = await postJournalEntry(tx, {
        description: `Reversal of sale ${sale.receiptNumber}`,
        sourceType: "SALE_REVERSAL",
        sourceId: sale.id,
        idempotencyKey: `sale-reversal:${sale.id}:revenue`,
        createdById: session.userId,
        lines: reversalLines(sale.saleJournalEntry.lines),
      });
      let cogsReversalId: string | null = null;
      if (sale.cogsJournalEntry) {
        cogsReversalId = await postJournalEntry(tx, {
          description: `COGS reversal of sale ${sale.receiptNumber}`,
          sourceType: "SALE_REVERSAL_COGS",
          sourceId: sale.id,
          idempotencyKey: `sale-reversal:${sale.id}:cogs`,
          createdById: session.userId,
          lines: reversalLines(sale.cogsJournalEntry.lines),
        });
        await tx.journalEntry.update({
          where: { id: sale.cogsJournalEntry.id },
          data: { status: "REVERSED", reversedByEntryId: cogsReversalId },
        });
      }
      await tx.journalEntry.update({
        where: { id: sale.saleJournalEntry.id },
        data: { status: "REVERSED", reversedByEntryId: revenueReversalId },
      });

      if (cashSession && cashBalance) {
        const cashMovement = await tx.cashMovement.create({
          data: {
            cashSessionId: cashSession.id,
            type: "SALE_REVERSAL",
            amount: sale.totalAmount.negated(),
            description: `Refund for ${sale.receiptNumber}`,
            referenceType: "SALE_REVERSAL",
            referenceId: sale.id,
            journalEntryId: revenueReversalId,
            createdById: session.userId,
          },
          select: { id: true },
        });
        void cashMovement;
        await tx.cashSession.update({
          where: { id: cashSession.id },
          data: { expectedClosingCash: cashBalance.minus(sale.totalAmount) },
        });
      }
      await tx.sale.update({
        where: { id: sale.id },
        data: { status: "REVERSED", reversalReason: parsed.data.reason, reversedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          userId: session.userId,
          action: "SALE_REVERSED",
          entityType: "Sale",
          entityId: sale.id,
          details: { reason: parsed.data.reason, revenueReversalId, cogsReversalId },
        },
      });
      await completeIdempotencyKey(tx, requestKey.data, sale.id);
      return { error: false, message: `Sale ${sale.receiptNumber} reversed and inventory restored.` };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "SALE_REVERSAL");
      if (replay?.sourceId === parsed.data.saleId) {
        result = { error: false, message: "Sale reversal was already recorded." };
      } else throw error;
    } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { error: true, message: "Sale, stock, or cash changed during reversal. Refresh and retry." };
    } else throw error;
  }

  if (!result.error) {
    revalidatePath("/pos");
    revalidatePath("/cash");
    revalidatePath("/inventory");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    revalidatePath("/accounting");
  }
  return result;
}
