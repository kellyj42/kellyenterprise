"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import {
  idSchema,
  inventoryItemSchema,
  stockAdjustmentSchema,
  stocktakeSchema,
} from "@/schemas";
import { getSession } from "@/lib/auth";
import {
  claimIdempotencyKey,
  completeIdempotencyKey,
  findIdempotencyReplay,
  isUniqueConstraintError,
} from "@/lib/accounting/idempotency";
import { postJournalEntry } from "@/lib/accounting/post-journal-entry";
import { recordStocktakeInTransaction } from "@/lib/inventory/record-stocktake";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { requestKeySchema } from "@/schemas/common";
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

export async function createInventoryItem(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();

  const parsed = inventoryItemSchema.safeParse({
    sku: getText(formData, "sku"),
    name: getText(formData, "name"),
    type: getText(formData, "type"),
    unitId: getText(formData, "unitId"),
    productId: getText(formData, "productId") || null,
    reorderLevel: getText(formData, "reorderLevel"),
    isActive: true,
  });

  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid inventory item.",
    };
  }

  const unit = await prisma.unitOfMeasure.findUnique({
    where: { id: parsed.data.unitId },
    select: { id: true },
  });
  if (!unit) {
    return { error: true, message: "Choose a valid unit of measure." };
  }

  if (parsed.data.type === "FINISHED_GOOD" && parsed.data.productId) {
    const product = await prisma.product.findUnique({
      where: { id: parsed.data.productId },
      select: { isActive: true, inventoryItem: { select: { id: true } } },
    });
    if (!product?.isActive) {
      return { error: true, message: "Choose an active product." };
    }
    if (product.inventoryItem) {
      return {
        error: true,
        message: "This product already has an inventory item.",
      };
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.create({
      data: {
        sku: parsed.data.sku,
        name: parsed.data.name,
        type: parsed.data.type,
        unitId: parsed.data.unitId,
        productId: parsed.data.productId || null,
        reorderLevel: parsed.data.reorderLevel,
        isActive: true,
      },
        select: { id: true },
      });
      await writeAuditLog(tx, { userId: session.userId, action: "INVENTORY_ITEM_CREATED", entityType: "InventoryItem", entityId: item.id, details: { sku: parsed.data.sku, type: parsed.data.type, unitId: parsed.data.unitId } });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error: true,
        message: "That SKU or linked product is already in use.",
      };
    }
    throw error;
  }

  revalidatePath("/inventory");
  return { error: false, message: "Inventory item added with zero stock." };
}

export async function adjustStock(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();

  const parsed = stockAdjustmentSchema.safeParse({
    inventoryItemId: getText(formData, "inventoryItemId"),
    direction: getText(formData, "direction"),
    quantity: getText(formData, "quantity"),
    reason: getText(formData, "reason"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));

  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page before recording this stock adjustment."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid stock adjustment.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const priorRequest = await tx.idempotencyRequest.findUnique({
          where: { requestKey: requestKey.data },
          select: { operation: true, sourceId: true },
        });
        if (priorRequest) {
          if (priorRequest.operation !== "STOCK_ADJUSTMENT" || !priorRequest.sourceId) {
            return { error: true, message: "This request key was already used for another operation." };
          }
          return { error: false, message: "Stock adjustment was already recorded." };
        }
        const item = await tx.inventoryItem.findUnique({
          where: { id: parsed.data.inventoryItemId },
          select: { currentStock: true, averageUnitCost: true, isActive: true, type: true, name: true },
        });

        if (!item?.isActive) {
          return { error: true, message: "Choose an active inventory item." };
        }

        const quantity = new Prisma.Decimal(parsed.data.quantity);
        const nextStock =
          parsed.data.direction === "IN"
            ? item.currentStock.plus(quantity)
            : item.currentStock.minus(quantity);

        if (nextStock.isNegative()) {
          return { error: true, message: "Stock cannot be adjusted below zero." };
        }

        await claimIdempotencyKey(tx, requestKey.data, "STOCK_ADJUSTMENT");

        await tx.inventoryItem.update({
          where: { id: parsed.data.inventoryItemId },
          data: { currentStock: nextStock },
        });
        const movement = await tx.stockMovement.create({
          data: {
            inventoryItemId: parsed.data.inventoryItemId,
            type:
              parsed.data.direction === "IN"
                ? "ADJUSTMENT_IN"
                : "ADJUSTMENT_OUT",
            quantityChange:
              parsed.data.direction === "IN" ? quantity : quantity.negated(),
            balanceAfter: nextStock,
            unitCost: item.averageUnitCost,
            totalCost: item.averageUnitCost
              .times(quantity)
              .toDecimalPlaces(2),
            referenceType: "MANUAL_ADJUSTMENT",
            notes: parsed.data.reason,
            createdById: session.userId,
          },
          select: { id: true },
        });
        const adjustmentCost = item.averageUnitCost
          .times(quantity)
          .toDecimalPlaces(2);
        let journalEntryId: string | null = null;
        if (adjustmentCost.greaterThan(0)) {
          const inventoryAccount = item.type === "RAW_MATERIAL" ? "1100" : "1200";
          journalEntryId = await postJournalEntry(tx, {
            description: `Stock ${parsed.data.direction === "IN" ? "increase" : "decrease"}: ${item.name}`,
            sourceType: "STOCK_ADJUSTMENT",
            sourceId: movement.id,
            idempotencyKey: `stock-adjustment:${movement.id}`,
            createdById: session.userId,
            lines: parsed.data.direction === "IN"
              ? [
                  { accountCode: inventoryAccount, debit: adjustmentCost, credit: new Prisma.Decimal(0) },
                  { accountCode: "5000", debit: new Prisma.Decimal(0), credit: adjustmentCost },
                ]
              : [
                  { accountCode: "5000", debit: adjustmentCost, credit: new Prisma.Decimal(0) },
                  { accountCode: inventoryAccount, debit: new Prisma.Decimal(0), credit: adjustmentCost },
                ],
          });
        }
        await tx.auditLog.create({
          data: {
            userId: session.userId,
            action: "STOCK_ADJUSTED",
            entityType: "StockMovement",
            entityId: movement.id,
            details: {
              inventoryItemId: parsed.data.inventoryItemId,
              direction: parsed.data.direction,
              quantity: quantity.toString(),
              reason: parsed.data.reason,
              journalEntryId,
            },
          },
        });
        await completeIdempotencyKey(tx, requestKey.data, movement.id);

        return { error: false, message: "Stock adjustment recorded." };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "STOCK_ADJUSTMENT");
      if (replay) result = { error: false, message: "Stock adjustment was already recorded." };
      else throw error;
    } else if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        error: true,
        message: "Stock changed during this adjustment. Please try again.",
      };
    } else throw error;
  }

  if (!result.error) revalidatePath("/inventory");
  return result;
}

export async function recordStocktake(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = stocktakeSchema.safeParse({
    inventoryItemId: getText(formData, "inventoryItemId"),
    countedQty: getText(formData, "countedQty"),
    reason: getText(formData, "reason"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));
  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page before recording this stocktake."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid stocktake count.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const stocktake = await recordStocktakeInTransaction(tx, {
          inventoryItemId: parsed.data.inventoryItemId,
          countedQty: new Prisma.Decimal(parsed.data.countedQty),
          reason: parsed.data.reason,
          createdById: session.userId,
          requestKey: requestKey.data,
        });

        return {
          error: false,
          message: stocktake.alreadyRecorded
            ? "Stocktake was already recorded."
            : stocktake.variance.isZero()
            ? `Count for ${stocktake.itemName} matched system stock.`
            : `Count for ${stocktake.itemName} recorded; stock adjusted by ${stocktake.variance.toFixed(4)}.`,
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "STOCKTAKE");
      if (replay) result = { error: false, message: "Stocktake was already recorded." };
      else throw error;
    } else if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        error: true,
        message: "Stock changed during the count. Refresh and recount the item.",
      };
    } else if (error instanceof Error && error.message.startsWith("Choose an active")) {
      return { error: true, message: error.message };
    } else throw error;
  }

  if (!result.error) {
    revalidatePath("/inventory");
    revalidatePath("/pos");
    revalidatePath("/production");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
  }
  return result;
}

export async function setInventoryItemActive(
  formData: FormData
): Promise<void> {
  const session = await requireSession();

  const id = idSchema.parse(getText(formData, "id"));
  const isActiveValue = getText(formData, "isActive");
  if (isActiveValue !== "true" && isActiveValue !== "false") {
    throw new Error("Invalid inventory item status.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.inventoryItem.update({ where: { id }, data: { isActive: isActiveValue === "true" } });
    await writeAuditLog(tx, { userId: session.userId, action: isActiveValue === "true" ? "INVENTORY_ITEM_ACTIVATED" : "INVENTORY_ITEM_DEACTIVATED", entityType: "InventoryItem", entityId: id });
  });

  revalidatePath("/inventory");
}
