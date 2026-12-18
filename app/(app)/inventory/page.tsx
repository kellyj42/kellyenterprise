import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { InventoryManager } from "@/components/inventory/inventory-manager";
import { formatKampalaDateTime } from "@/lib/timezones";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default function InventoryPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Inventory
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Track stock levels and record audited quantity adjustments.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading inventory...</p>}>
        <InventoryData />
      </Suspense>
    </div>
  );
}

async function InventoryData() {
  await connection();

  const [units, products, items, movements, stocktakes] = await Promise.all([
    prisma.unitOfMeasure.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, symbol: true },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        size: true,
        inventoryItem: { select: { id: true } },
      },
    }),
    prisma.inventoryItem.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        sku: true,
        name: true,
        type: true,
        currentStock: true,
        reorderLevel: true,
        isActive: true,
        unit: { select: { symbol: true } },
        product: { select: { name: true, size: true } },
      },
    }),
    prisma.stockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        type: true,
        quantityChange: true,
        balanceAfter: true,
        notes: true,
        createdAt: true,
        inventoryItem: { select: { name: true, sku: true, unit: { select: { symbol: true } } } },
      },
    }),
    prisma.stocktake.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        systemQty: true,
        countedQty: true,
        variance: true,
        reason: true,
        createdAt: true,
        inventoryItem: {
          select: { name: true, sku: true, unit: { select: { symbol: true } } },
        },
      },
    }),
  ]);

  return (
    <InventoryManager
      units={units}
      products={products
        .filter((product) => !product.inventoryItem)
        .map(({ id, name, size }) => ({ id, name, size }))}
      items={items.map((item) => ({
        ...item,
        currentStock: item.currentStock.toString(),
        reorderLevel: item.reorderLevel.toString(),
        productName: item.product
          ? [item.product.name, item.product.size].filter(Boolean).join(" ")
          : null,
      }))}
      movements={movements.map((movement) => ({
        ...movement,
        quantityChange: movement.quantityChange.toString(),
        balanceAfter: movement.balanceAfter.toString(),
        createdAt: formatKampalaDateTime(movement.createdAt),
        itemName: movement.inventoryItem.name,
        itemSku: movement.inventoryItem.sku,
        unit: movement.inventoryItem.unit.symbol,
      }))}
      stocktakes={stocktakes.map((stocktake) => ({
        ...stocktake,
        systemQty: stocktake.systemQty.toString(),
        countedQty: stocktake.countedQty.toString(),
        variance: stocktake.variance.toString(),
        createdAt: formatKampalaDateTime(stocktake.createdAt),
        itemName: stocktake.inventoryItem.name,
        itemSku: stocktake.inventoryItem.sku,
        unit: stocktake.inventoryItem.unit.symbol,
      }))}
      requestKeys={{ adjustment: randomUUID(), stocktake: randomUUID() }}
    />
  );
}
