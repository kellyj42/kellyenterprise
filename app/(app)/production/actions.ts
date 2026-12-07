"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import { productionBatchSchema, recipeSchema } from "@/schemas";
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

function isSerializationConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

export async function createRecipe(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  await requireSession();
  let items: unknown;
  try {
    items = JSON.parse(getText(formData, "items"));
  } catch {
    return { error: true, message: "Recipe ingredients are invalid." };
  }

  const parsed = recipeSchema.safeParse({
    productId: getText(formData, "productId"),
    name: getText(formData, "name"),
    yieldQty: getText(formData, "yieldQty"),
    notes: getText(formData, "notes"),
    items,
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid recipe.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const product = await tx.product.findFirst({
          where: { id: parsed.data.productId, isActive: true },
          select: {
            id: true,
            isActive: true,
            inventoryItem: {
              select: { id: true, type: true, isActive: true },
            },
          },
        });
        if (
          !product?.inventoryItem?.isActive ||
          product.inventoryItem.type !== "FINISHED_GOOD"
        ) {
          return {
            error: true,
            message: "Choose an active product with finished-goods inventory.",
          };
        }

        const ingredients = await tx.inventoryItem.findMany({
          where: {
            id: { in: parsed.data.items.map((item) => item.inventoryItemId) },
            type: "RAW_MATERIAL",
            isActive: true,
          },
          select: { id: true, unitId: true },
        });
        if (ingredients.length !== parsed.data.items.length) {
          return {
            error: true,
            message: "Choose active raw-material inventory items only.",
          };
        }

        const latestRecipe = await tx.recipe.findFirst({
          where: { productId: product.id },
          orderBy: { version: "desc" },
          select: { version: true },
        });
        const version = (latestRecipe?.version ?? 0) + 1;
        await tx.recipe.updateMany({
          where: { productId: product.id, isActive: true },
          data: { isActive: false },
        });

        await tx.recipe.create({
          data: {
            productId: product.id,
            version,
            name: parsed.data.name,
            yieldQty: new Prisma.Decimal(parsed.data.yieldQty),
            notes: parsed.data.notes || null,
            items: {
              create: parsed.data.items.map((item) => {
                const ingredient = ingredients.find(
                  (entry) => entry.id === item.inventoryItemId
                );
                if (!ingredient) {
                  throw new Error("Recipe ingredient validation failed.");
                }
                return {
                  inventoryItemId: ingredient.id,
                  unitId: ingredient.unitId,
                  quantity: new Prisma.Decimal(item.quantity),
                };
              }),
            },
          },
        });

        return {
          error: false,
          message: `Recipe version ${version} saved.`,
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Recipe versions changed concurrently. Refresh and retry.",
      };
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error: true,
        message: "A recipe version was created at the same time. Refresh and retry.",
      };
    }
    throw error;
  }

  if (!result.error) revalidatePath("/production");
  return result;
}

export async function recordProductionBatch(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = productionBatchSchema.safeParse({
    recipeId: getText(formData, "recipeId"),
    plannedQty: getText(formData, "plannedQty"),
    actualQty: getText(formData, "actualQty"),
    notes: getText(formData, "notes"),
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid production batch.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const recipe = await tx.recipe.findFirst({
          where: { id: parsed.data.recipeId, isActive: true },
          select: {
            id: true,
            yieldQty: true,
            product: {
              select: {
                id: true,
                isActive: true,
                inventoryItem: {
                  select: {
                    id: true,
                    type: true,
                    isActive: true,
                    currentStock: true,
                    averageUnitCost: true,
                  },
                },
              },
            },
            items: {
              select: {
                quantity: true,
                unitId: true,
                inventoryItem: {
                  select: {
                    id: true,
                    name: true,
                    currentStock: true,
                    averageUnitCost: true,
                    isActive: true,
                  },
                },
              },
            },
          },
        });
        if (
          !recipe?.product.isActive ||
          !recipe.product.inventoryItem?.isActive
        ) {
          return {
            error: true,
            message: "Choose a recipe with active finished-goods inventory.",
          };
        }
        if (recipe.product.inventoryItem.type !== "FINISHED_GOOD") {
          return {
            error: true,
            message: "The recipe output must be a finished good.",
          };
        }
        if (
          recipe.items.length === 0 ||
          recipe.items.some((item) => !item.inventoryItem.isActive)
        ) {
          return {
            error: true,
            message: "The recipe has no active raw-material ingredients.",
          };
        }

        const plannedQty = new Prisma.Decimal(parsed.data.plannedQty);
        const actualQty = new Prisma.Decimal(parsed.data.actualQty);
        const productionRatio = actualQty.dividedBy(recipe.yieldQty);
        const plannedRatio = plannedQty.dividedBy(recipe.yieldQty);
        const consumptionRatio = plannedQty.greaterThan(actualQty)
          ? plannedRatio
          : productionRatio;
        const consumptionLines = recipe.items.map((item) => {
          const expectedQty = item.quantity
            .times(plannedRatio)
            .toDecimalPlaces(4);
          const actualConsumption = item.quantity
            .times(consumptionRatio)
            .toDecimalPlaces(4);
          const wastageQty = actualConsumption.greaterThan(expectedQty)
            ? actualConsumption.minus(expectedQty)
            : new Prisma.Decimal(0);
          const totalCost = item.inventoryItem.averageUnitCost
            .times(actualConsumption)
            .toDecimalPlaces(2);
          return {
            item,
            expectedQty,
            actualConsumption,
            wastageQty,
            totalCost,
            balanceAfter: item.inventoryItem.currentStock.minus(
              actualConsumption
            ),
          };
        });
        const insufficient = consumptionLines.find((line) =>
          line.balanceAfter.isNegative()
        );
        if (insufficient) {
          return {
            error: true,
            message: `Not enough ${insufficient.item.inventoryItem.name} for this batch.`,
          };
        }

        const totalBatchCost = consumptionLines.reduce(
          (total, line) => total.plus(line.totalCost),
          new Prisma.Decimal(0)
        );
        const outputInventory = recipe.product.inventoryItem;
        const outputStockAfter = outputInventory.currentStock.plus(actualQty);
        const batchUnitCost = totalBatchCost
          .dividedBy(actualQty)
          .toDecimalPlaces(4);
        const outputAverageCost = outputStockAfter.isZero()
          ? batchUnitCost
          : outputInventory.currentStock
              .times(outputInventory.averageUnitCost)
              .plus(totalBatchCost)
              .dividedBy(outputStockAfter)
              .toDecimalPlaces(4);

        const batch = await tx.productionBatch.create({
          data: {
            batchNumber: `PRD-${randomUUID().slice(0, 8).toUpperCase()}`,
            productId: recipe.product.id,
            recipeId: recipe.id,
            plannedQty,
            actualQty,
            wastageQty: plannedQty.greaterThan(actualQty)
              ? plannedQty.minus(actualQty)
              : new Prisma.Decimal(0),
            totalBatchCost,
            unitCost: batchUnitCost,
            notes: parsed.data.notes || null,
            createdById: session.userId,
            consumptions: {
              create: consumptionLines.map((line) => ({
                inventoryItemId: line.item.inventoryItem.id,
                unitId: line.item.unitId,
                expectedQty: line.expectedQty,
                actualQty: line.actualConsumption,
                wastageQty: line.wastageQty,
                unitCost: line.item.inventoryItem.averageUnitCost,
                totalCost: line.totalCost,
              })),
            },
          },
          select: { id: true, batchNumber: true },
        });

        for (const line of consumptionLines) {
          await tx.inventoryItem.update({
            where: { id: line.item.inventoryItem.id },
            data: { currentStock: line.balanceAfter },
          });
          await tx.stockMovement.create({
            data: {
              inventoryItemId: line.item.inventoryItem.id,
              type: "PRODUCTION_CONSUMPTION",
              quantityChange: line.actualConsumption.negated(),
              balanceAfter: line.balanceAfter,
              unitCost: line.item.inventoryItem.averageUnitCost,
              totalCost: line.totalCost,
              referenceType: "PRODUCTION_BATCH",
              referenceId: batch.id,
              createdById: session.userId,
            },
          });
        }

        await tx.inventoryItem.update({
          where: { id: outputInventory.id },
          data: {
            currentStock: outputStockAfter,
            averageUnitCost: outputAverageCost,
          },
        });
        await tx.stockMovement.create({
          data: {
            inventoryItemId: outputInventory.id,
            type: "PRODUCTION_OUTPUT",
            quantityChange: actualQty,
            balanceAfter: outputStockAfter,
            unitCost: batchUnitCost,
            totalCost: totalBatchCost,
            referenceType: "PRODUCTION_BATCH",
            referenceId: batch.id,
            createdById: session.userId,
          },
        });

        if (totalBatchCost.greaterThan(0)) {
          const journalEntryId = await postJournalEntry(tx, {
            description: `Production batch ${batch.batchNumber}`,
            sourceType: "PRODUCTION",
            sourceId: batch.id,
            idempotencyKey: `production:${batch.id}`,
            createdById: session.userId,
            lines: [
              {
                accountCode: "1200",
                debit: totalBatchCost,
                credit: new Prisma.Decimal(0),
              },
              {
                accountCode: "1100",
                debit: new Prisma.Decimal(0),
                credit: totalBatchCost,
              },
            ],
          });
          await tx.productionBatch.update({
            where: { id: batch.id },
            data: { journalEntryId },
          });
        }

        return {
          error: false,
          message: `Production batch ${batch.batchNumber} recorded.`,
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Inventory changed during production. Refresh and try again.",
      };
    }
    throw error;
  }

  if (!result.error) {
    revalidatePath("/production");
    revalidatePath("/inventory");
    revalidatePath("/pos");
    revalidatePath("/dashboard");
  }
  return result;
}
