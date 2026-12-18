import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { ProductionManager } from "@/components/production/production-manager";
import { formatKampalaDateTime } from "@/lib/timezones";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default function ProductionPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Production
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Define product recipes and record batches with ingredient consumption and finished stock output.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading production data...</p>}>
        <ProductionData />
      </Suspense>
    </div>
  );
}

async function ProductionData() {
  await connection();

  const [products, ingredients, units, recipes, batches] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        size: true,
        inventoryItem: {
          select: { id: true, isActive: true, type: true },
        },
      },
    }),
    prisma.inventoryItem.findMany({
      where: { isActive: true, type: "RAW_MATERIAL" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        sku: true,
        currentStock: true,
        unit: { select: { id: true, symbol: true } },
      },
    }),
    prisma.unitOfMeasure.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, symbol: true },
    }),
    prisma.recipe.findMany({
      where: { isActive: true },
      orderBy: [{ product: { name: "asc" } }, { version: "desc" }],
      select: {
        id: true,
        name: true,
        version: true,
        yieldQty: true,
        product: { select: { name: true, size: true } },
        items: {
          select: {
            id: true,
            unitId: true,
            quantity: true,
            unit: { select: { symbol: true } },
            inventoryItem: {
              select: {
                id: true,
                name: true,
                unit: { select: { symbol: true } },
              },
            },
          },
        },
      },
    }),
    prisma.productionBatch.findMany({
      orderBy: { productionDate: "desc" },
      take: 20,
      select: {
        id: true,
        batchNumber: true,
        productionDate: true,
        actualQty: true,
        wastageQty: true,
        totalBatchCost: true,
        product: { select: { name: true, size: true } },
        recipe: { select: { name: true } },
        consumptions: {
          select: {
            id: true,
            expectedQty: true,
            actualQty: true,
            wastageQty: true,
            unit: { select: { symbol: true } },
            inventoryItem: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  return (
    <ProductionManager
      batchRequestKey={randomUUID()}
      products={products.flatMap((product) => {
        const inventoryItem = product.inventoryItem;
        if (
          !inventoryItem?.isActive ||
          inventoryItem.type !== "FINISHED_GOOD"
        ) {
          return [];
        }
        return [
          {
            id: product.id,
            name: product.name,
            size: product.size,
          },
        ];
      })}
      ingredients={ingredients.map((item) => ({
        ...item,
        currentStock: item.currentStock.toString(),
      }))}
      units={units}
      recipes={recipes.map((recipe) => ({
        id: recipe.id,
        name: recipe.name,
        version: recipe.version,
        yieldQty: recipe.yieldQty.toString(),
        productName: [recipe.product.name, recipe.product.size]
          .filter(Boolean)
          .join(" "),
        ingredients: recipe.items.map((item) => ({
          id: item.id,
          inventoryItemId: item.inventoryItem.id,
          unitId: item.unitId,
          name: item.inventoryItem.name,
          quantity: item.quantity.toString(),
          unit: item.unit.symbol,
        })),
      }))}
      batches={batches.map((batch) => ({
        ...batch,
        productionDate: formatKampalaDateTime(batch.productionDate),
        actualQty: batch.actualQty.toString(),
        wastageQty: batch.wastageQty.toString(),
        totalBatchCost: batch.totalBatchCost.toString(),
        productName: [batch.product.name, batch.product.size]
          .filter(Boolean)
          .join(" "),
        recipeName: batch.recipe?.name ?? "Recipe unavailable",
        consumptions: batch.consumptions.map((consumption) => ({
          id: consumption.id,
          name: consumption.inventoryItem.name,
          expectedQty: consumption.expectedQty.toString(),
          actualQty: consumption.actualQty.toString(),
          varianceQty: consumption.actualQty
            .minus(consumption.expectedQty)
            .toString(),
          wastageQty: consumption.wastageQty.toString(),
          unit: consumption.unit.symbol,
        })),
      }))}
    />
  );
}
