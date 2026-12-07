"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import { saleCheckoutSchema } from "@/schemas";
import { getSession } from "@/lib/auth";
import { postJournalEntry } from "@/lib/accounting/post-journal-entry";
import { prisma } from "@/lib/prisma";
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
  });

  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid sale.",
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
        const cashSession = await tx.cashSession.findFirst({
          where: { status: "OPEN" },
          orderBy: { openedAt: "desc" },
          select: { id: true },
        });
        if (!cashSession) {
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

        if (amountReceived.lessThan(subtotalAmount)) {
          return {
            error: true,
            message: "Cash received must cover the sale total.",
          };
        }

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
            cashSessionId: cashSession.id,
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
                method: "CASH",
                amountDue: subtotalAmount,
                amountReceived,
                changeDue: amountReceived.minus(subtotalAmount),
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

        const saleJournalEntryId = await postJournalEntry(tx, {
          description: `Cash sale ${receiptNumber}`,
          sourceType: "SALE",
          sourceId: sale.id,
          idempotencyKey: `sale:${sale.id}:revenue`,
          createdById: session.userId,
          lines: [
            {
              accountCode: "1000",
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

        return {
          error: false,
          message: `Sale ${receiptNumber} completed. Change: ${amountReceived
            .minus(subtotalAmount)
            .toFixed(2)} UGX.`,
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        error: true,
        message: "Stock or cash changed during checkout. Refresh and try again.",
      };
    }
    throw error;
  }

  if (!result.error) {
    revalidatePath("/pos");
    revalidatePath("/cash");
    revalidatePath("/inventory");
    revalidatePath("/dashboard");
  }
  return result;
}
