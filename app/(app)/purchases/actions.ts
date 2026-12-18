"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PaymentMethod, Prisma } from "../../../generated/prisma/client";
import {
  idSchema,
  purchasePaymentSchema,
  purchaseSchema,
  supplierSchema,
  updateSupplierSchema,
} from "@/schemas";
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
import { getUnitConversionFactor } from "@/lib/units/conversion";
import {
  isPaymentMethodEnabled,
  PAYMENT_METHOD_ACCOUNT_CODES,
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

function isSerializationConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

export async function createSupplier(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = supplierSchema.safeParse({
    name: getText(formData, "name"),
    phone: getText(formData, "phone"),
    email: getText(formData, "email"),
    address: getText(formData, "address"),
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid supplier details.",
    };
  }

  await prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.create({
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
    },
      select: { id: true },
    });
    await writeAuditLog(tx, { userId: session.userId, action: "SUPPLIER_CREATED", entityType: "Supplier", entityId: supplier.id, details: { name: parsed.data.name } });
  });
  revalidatePath("/purchases");
  return { error: false, message: "Supplier added." };
}

export async function updateSupplier(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = updateSupplierSchema.safeParse({
    id: getText(formData, "id"),
    name: getText(formData, "name"),
    phone: getText(formData, "phone"),
    email: getText(formData, "email"),
    address: getText(formData, "address"),
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid supplier details.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.supplier.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        email: parsed.data.email || null,
        address: parsed.data.address || null,
      },
      });
      await writeAuditLog(tx, { userId: session.userId, action: "SUPPLIER_UPDATED", entityType: "Supplier", entityId: parsed.data.id, details: { name: parsed.data.name } });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return { error: true, message: "This supplier no longer exists. Refresh and try again." };
    }
    throw error;
  }

  revalidatePath("/purchases");
  revalidatePath("/reports");
  return { error: false, message: "Supplier updated." };
}

export async function setSupplierActive(formData: FormData): Promise<void> {
  const session = await requireSession();
  const parsedId = idSchema.safeParse(getText(formData, "id"));
  if (!parsedId.success) throw new Error("Invalid supplier.");
  const isActiveValue = getText(formData, "isActive");
  if (isActiveValue !== "true" && isActiveValue !== "false") {
    throw new Error("Invalid supplier status.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.supplier.update({ where: { id: parsedId.data }, data: { isActive: isActiveValue === "true" } });
    await writeAuditLog(tx, { userId: session.userId, action: isActiveValue === "true" ? "SUPPLIER_ACTIVATED" : "SUPPLIER_DEACTIVATED", entityType: "Supplier", entityId: parsedId.data });
  });

  revalidatePath("/purchases");
}

export async function recordPurchase(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  let items: unknown;
  try {
    items = JSON.parse(getText(formData, "items"));
  } catch {
    return { error: true, message: "Purchase items are invalid." };
  }

  const parsed = purchaseSchema.safeParse({
    supplierId: getText(formData, "supplierId"),
    notes: getText(formData, "notes"),
    amountPaid: getText(formData, "amountPaid") || "0",
    paymentMethod: getText(formData, "paymentMethod"),
    items,
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));
  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page before retrying this purchase."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid purchase.",
    };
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
          if (previousRequest.operation !== "PURCHASE" || !previousRequest.sourceId) {
            return { error: true, message: "This request key was already used for another operation." };
          }
          return { error: false, message: "Purchase was already recorded." };
        }
        const supplierId = parsed.data.supplierId || null;
        if (supplierId) {
          const supplier = await tx.supplier.findFirst({
            where: { id: supplierId, isActive: true },
            select: { id: true },
          });
          if (!supplier) {
            return { error: true, message: "Choose an active supplier." };
          }
        }

        const inventoryItems = await tx.inventoryItem.findMany({
          where: {
            id: { in: parsed.data.items.map((item) => item.inventoryItemId) },
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            type: true,
            unitId: true,
            unit: { select: { symbol: true } },
            currentStock: true,
            averageUnitCost: true,
          },
        });
        if (inventoryItems.length !== parsed.data.items.length) {
          return {
            error: true,
            message: "Some selected inventory items are no longer active.",
          };
        }

        const inventoryById = new Map(
          inventoryItems.map((item) => [item.id, item])
        );
        const requestedUnitIds = [
          ...new Set(parsed.data.items.map((item) => item.unitId)),
        ];
        const purchaseUnits = await tx.unitOfMeasure.findMany({
          where: { id: { in: requestedUnitIds } },
          select: { id: true, symbol: true },
        });
        const purchaseUnitById = new Map(
          purchaseUnits.map((unit) => [unit.id, unit])
        );
        const lines = parsed.data.items.map((item) => {
          const inventoryItem = inventoryById.get(item.inventoryItemId);
          const purchaseUnit = purchaseUnitById.get(item.unitId);
          if (!inventoryItem || !purchaseUnit) return null;

          const quantity = new Prisma.Decimal(item.quantity);
          const unitCost = new Prisma.Decimal(item.unitCost);
          const conversionFactor = getUnitConversionFactor(
            purchaseUnit.symbol,
            inventoryItem.unit.symbol
          );
          if (!conversionFactor) return null;
          return {
            inventoryItem,
            unitId: purchaseUnit.id,
            quantity,
            unitCost,
            stockQuantity: quantity.times(conversionFactor),
            stockUnitCost: unitCost
              .dividedBy(conversionFactor)
              .toDecimalPlaces(4),
            lineTotal: quantity.times(unitCost).toDecimalPlaces(2),
          };
        });
        if (lines.some((line) => line === null)) {
          return { error: true, message: "Invalid inventory item in purchase." };
        }
        const validLines = lines.filter((line) => line !== null);
        const totalAmount = validLines.reduce(
          (total, line) => total.plus(line.lineTotal),
          new Prisma.Decimal(0)
        );
        const amountPaid = new Prisma.Decimal(parsed.data.amountPaid);
        if (amountPaid.greaterThan(totalAmount)) {
          return {
            error: true,
            message: "Amount paid cannot exceed the purchase total.",
          };
        }

        const rawPaymentMethod = parsed.data.paymentMethod;
        if (amountPaid.greaterThan(0) && !rawPaymentMethod) {
          return {
            error: true,
            message: "Choose a payment method for the amount paid.",
          };
        }
        const paymentMethod = rawPaymentMethod || PaymentMethod.CASH;
        let cashSession: { id: string } | null = null;
        let cashBalance: Prisma.Decimal | null = null;
        if (amountPaid.greaterThan(0)) {
          const settings = await tx.businessSettings.findUniqueOrThrow({
            where: { id: "default" },
            select: SYSTEM_SETTINGS_SELECT,
          });
          if (!isPaymentMethodEnabled(settings, paymentMethod)) {
            return {
              error: true,
              message: `Payment method ${paymentMethod} is disabled in Settings.`,
            };
          }
          if (paymentMethod === PaymentMethod.CASH) {
            cashSession = await tx.cashSession.findFirst({
              where: { status: "OPEN" },
              orderBy: { openedAt: "desc" },
              select: { id: true },
            });
          }
          if (paymentMethod === PaymentMethod.CASH && !cashSession) {
            return {
              error: true,
              message: "Open a cash session before paying for this purchase.",
            };
          }
          if (cashSession) {
            const movementTotal = await tx.cashMovement.aggregate({
              where: { cashSessionId: cashSession.id },
              _sum: { amount: true },
            });
            cashBalance = movementTotal._sum.amount ?? new Prisma.Decimal(0);
            if (amountPaid.greaterThan(cashBalance)) {
              return {
                error: true,
                message: "Cash paid cannot exceed the current session balance.",
              };
            }
          }
        }

        await claimIdempotencyKey(tx, requestKey.data, "PURCHASE");

        const purchaseNumber = `PUR-${randomUUID()
          .slice(0, 8)
          .toUpperCase()}`;
        const purchase = await tx.purchase.create({
          data: {
            purchaseNumber,
            supplierId,
            totalAmount,
            amountPaid,
            paymentStatus: amountPaid.isZero()
              ? "UNPAID"
              : amountPaid.equals(totalAmount)
                ? "PAID"
                : "PARTIAL",
            notes: parsed.data.notes || null,
            createdById: session.userId,
            items: {
              create: validLines.map((line) => ({
                inventoryItemId: line.inventoryItem.id,
                unitId: line.unitId,
                quantity: line.quantity,
                unitCost: line.unitCost,
                lineTotal: line.lineTotal,
              })),
            },
          },
          select: { id: true },
        });
        if (amountPaid.greaterThan(0)) {
          await tx.purchasePayment.create({
            data: {
              purchaseId: purchase.id,
              amount: amountPaid,
              paymentMethod,
              createdById: session.userId,
            },
          });
        }

        for (const line of validLines) {
          const stockAfter = line.inventoryItem.currentStock.plus(
            line.stockQuantity
          );
          const newAverageCost = stockAfter.isZero()
            ? line.stockUnitCost
            : line.inventoryItem.currentStock
                .times(line.inventoryItem.averageUnitCost)
                .plus(line.lineTotal)
                .dividedBy(stockAfter)
                .toDecimalPlaces(4);
          await tx.inventoryItem.update({
            where: { id: line.inventoryItem.id },
            data: {
              currentStock: stockAfter,
              averageUnitCost: newAverageCost,
            },
          });
          await tx.stockMovement.create({
            data: {
              inventoryItemId: line.inventoryItem.id,
              type: "PURCHASE_RECEIPT",
              quantityChange: line.stockQuantity,
              balanceAfter: stockAfter,
              unitCost: line.stockUnitCost,
              totalCost: line.lineTotal,
              referenceType: "PURCHASE",
              referenceId: purchase.id,
              createdById: session.userId,
            },
          });
        }

        if (cashSession && cashBalance) {
          const newCashBalance = cashBalance.minus(amountPaid);
          await tx.cashMovement.create({
            data: {
              cashSessionId: cashSession.id,
              type: "SUPPLIER_PAYMENT_OUT",
              amount: amountPaid.negated(),
              description: `Payment for ${purchaseNumber}`,
              referenceType: "PURCHASE",
              referenceId: purchase.id,
              createdById: session.userId,
            },
          });
          await tx.cashSession.update({
            where: { id: cashSession.id },
            data: { expectedClosingCash: newCashBalance },
          });
        }

        const inventoryCostByAccount = new Map<string, Prisma.Decimal>();
        for (const line of validLines) {
          const accountCode =
            line.inventoryItem.type === "RAW_MATERIAL" ? "1100" : "1200";
          inventoryCostByAccount.set(
            accountCode,
            (inventoryCostByAccount.get(accountCode) ?? new Prisma.Decimal(0))
              .plus(line.lineTotal)
          );
        }

        const purchaseJournalLines = [...inventoryCostByAccount].map(
          ([accountCode, amount]) => ({
            accountCode,
            debit: amount,
            credit: new Prisma.Decimal(0),
          })
        );
        if (amountPaid.greaterThan(0)) {
          purchaseJournalLines.push({
            accountCode: PAYMENT_METHOD_ACCOUNT_CODES[paymentMethod],
            debit: new Prisma.Decimal(0),
            credit: amountPaid,
          });
        }
        const amountPayable = totalAmount.minus(amountPaid);
        if (amountPayable.greaterThan(0)) {
          purchaseJournalLines.push({
            accountCode: "2000",
            debit: new Prisma.Decimal(0),
            credit: amountPayable,
          });
        }

        const journalEntryId = await postJournalEntry(tx, {
          description: `Purchase ${purchaseNumber}`,
          sourceType: "PURCHASE",
          sourceId: purchase.id,
          idempotencyKey: `purchase:${purchase.id}`,
          createdById: session.userId,
          lines: purchaseJournalLines,
        });
        await tx.purchase.update({
          where: { id: purchase.id },
          data: { journalEntryId },
        });
        await writeAuditLog(tx, { userId: session.userId, action: "PURCHASE_RECORDED", entityType: "Purchase", entityId: purchase.id, details: { purchaseNumber, amount: totalAmount.toString(), amountPaid: amountPaid.toString(), supplierId } });
        await completeIdempotencyKey(tx, requestKey.data, purchase.id);

        return {
          error: false,
          message: `Purchase ${purchaseNumber} recorded.`,
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "PURCHASE");
      if (replay) result = { error: false, message: "Purchase was already recorded." };
      else throw error;
    } else if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Stock or cash changed during this purchase. Please try again.",
      };
    } else throw error;
  }

  if (!result.error) {
    revalidatePath("/purchases");
    revalidatePath("/inventory");
    revalidatePath("/cash");
    revalidatePath("/pos");
  }
  return result;
}

export async function recordPurchasePayment(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = purchasePaymentSchema.safeParse({
    purchaseId: getText(formData, "purchaseId"),
    amount: getText(formData, "amount"),
    paymentMethod: getText(formData, "paymentMethod"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));
  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page before retrying this payment."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid supplier payment.",
    };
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
          if (previousRequest.operation !== "PURCHASE_PAYMENT" || !previousRequest.sourceId) {
            return { error: true, message: "This request key was already used for another operation." };
          }
          return { error: false, message: "Supplier payment was already recorded." };
        }
        const purchase = await tx.purchase.findUnique({
          where: { id: parsed.data.purchaseId },
          select: {
            id: true,
            purchaseNumber: true,
            totalAmount: true,
            amountPaid: true,
          },
        });
        if (!purchase) {
          return { error: true, message: "Purchase not found." };
        }

        const amount = new Prisma.Decimal(parsed.data.amount);
        const amountRemaining = purchase.totalAmount.minus(purchase.amountPaid);
        if (amount.greaterThan(amountRemaining)) {
          return {
            error: true,
            message: "Payment cannot exceed the remaining purchase balance.",
          };
        }

        const settings = await tx.businessSettings.findUniqueOrThrow({
          where: { id: "default" },
          select: SYSTEM_SETTINGS_SELECT,
        });
        if (!isPaymentMethodEnabled(settings, parsed.data.paymentMethod)) {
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
            message: "Open a cash session before paying a supplier in cash.",
          };
        }
        let cashBalance: Prisma.Decimal | null = null;
        if (cashSession) {
          const movementTotal = await tx.cashMovement.aggregate({
            where: { cashSessionId: cashSession.id },
            _sum: { amount: true },
          });
          cashBalance = movementTotal._sum.amount ?? new Prisma.Decimal(0);
          if (amount.greaterThan(cashBalance)) {
            return {
              error: true,
              message: "Payment cannot exceed the current session cash balance.",
            };
          }
        }

        await claimIdempotencyKey(tx, requestKey.data, "PURCHASE_PAYMENT");

        const updatedAmountPaid = purchase.amountPaid.plus(amount);
        await tx.purchase.update({
          where: { id: purchase.id },
          data: {
            amountPaid: updatedAmountPaid,
            paymentStatus: updatedAmountPaid.equals(purchase.totalAmount)
              ? "PAID"
              : "PARTIAL",
          },
        });
        const purchasePayment = await tx.purchasePayment.create({
          data: {
            purchaseId: purchase.id,
            amount,
            paymentMethod: parsed.data.paymentMethod,
            createdById: session.userId,
          },
        });
        const cashMovement = cashSession
          ? await tx.cashMovement.create({
              data: {
                cashSessionId: cashSession.id,
                type: "SUPPLIER_PAYMENT_OUT",
                amount: amount.negated(),
                description: `Payment for ${purchase.purchaseNumber}`,
                referenceType: "PURCHASE",
                referenceId: purchase.id,
                createdById: session.userId,
              },
              select: { id: true },
            })
          : null;
        const journalEntryId = await postJournalEntry(tx, {
          description: `Supplier payment for ${purchase.purchaseNumber}`,
          sourceType: "PURCHASE_PAYMENT",
          sourceId: purchasePayment.id,
          idempotencyKey: `purchase-payment:${purchasePayment.id}`,
          createdById: session.userId,
          lines: [
            {
              accountCode: "2000",
              debit: amount,
              credit: new Prisma.Decimal(0),
            },
            {
              accountCode:
                PAYMENT_METHOD_ACCOUNT_CODES[parsed.data.paymentMethod],
              debit: new Prisma.Decimal(0),
              credit: amount,
            },
          ],
        });
        if (cashMovement) {
          await tx.cashMovement.update({
            where: { id: cashMovement.id },
            data: { journalEntryId },
          });
        }
        if (cashSession && cashBalance) {
          await tx.cashSession.update({
            where: { id: cashSession.id },
            data: { expectedClosingCash: cashBalance.minus(amount) },
          });
        }
        await writeAuditLog(tx, { userId: session.userId, action: "PURCHASE_PAYMENT_RECORDED", entityType: "PurchasePayment", entityId: purchasePayment.id, details: { purchaseId: purchase.id, amount: amount.toString(), paymentMethod: parsed.data.paymentMethod } });
        await completeIdempotencyKey(tx, requestKey.data, purchasePayment.id);

        return {
          error: false,
          message: `Payment for ${purchase.purchaseNumber} recorded.`,
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "PURCHASE_PAYMENT");
      if (replay) result = { error: false, message: "Supplier payment was already recorded." };
      else throw error;
    } else if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Purchase or cash changed during payment. Refresh and retry.",
      };
    } else throw error;
  }

  if (!result.error) {
    revalidatePath("/purchases");
    revalidatePath("/cash");
  }
  return result;
}
