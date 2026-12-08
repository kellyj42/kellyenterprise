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
import { recordStocktakeInTransaction } from "@/lib/inventory/record-stocktake";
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

export async function createInventoryItem(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  await requireSession();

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
    await prisma.inventoryItem.create({
      data: {
        sku: parsed.data.sku,
        name: parsed.data.name,
        type: parsed.data.type,
        unitId: parsed.data.unitId,
        productId: parsed.data.productId || null,
        reorderLevel: parsed.data.reorderLevel,
        isActive: true,
      },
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

  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid stock adjustment.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const item = await tx.inventoryItem.findUnique({
          where: { id: parsed.data.inventoryItemId },
          select: { currentStock: true, averageUnitCost: true, isActive: true },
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

        await tx.inventoryItem.update({
          where: { id: parsed.data.inventoryItemId },
          data: { currentStock: nextStock },
        });
        await tx.stockMovement.create({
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
        });

        return { error: false, message: "Stock adjustment recorded." };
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
        message: "Stock changed during this adjustment. Please try again.",
      };
    }
    throw error;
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
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid stocktake count.",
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
        });

        return {
          error: false,
          message: stocktake.variance.isZero()
            ? `Count for ${stocktake.itemName} matched system stock.`
            : `Count for ${stocktake.itemName} recorded; stock adjusted by ${stocktake.variance.toFixed(4)}.`,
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
        message: "Stock changed during the count. Refresh and recount the item.",
      };
    }
    if (error instanceof Error && error.message.startsWith("Choose an active")) {
      return { error: true, message: error.message };
    }
    throw error;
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
  await requireSession();

  const id = idSchema.parse(getText(formData, "id"));
  const isActiveValue = getText(formData, "isActive");
  if (isActiveValue !== "true" && isActiveValue !== "false") {
    throw new Error("Invalid inventory item status.");
  }

  await prisma.inventoryItem.update({
    where: { id },
    data: { isActive: isActiveValue === "true" },
  });

  revalidatePath("/inventory");
}
