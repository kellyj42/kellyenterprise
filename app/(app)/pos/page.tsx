import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { PointOfSale } from "@/components/pos/point-of-sale";
import { formatKampalaDateTime } from "@/lib/timezones";
import { prisma } from "@/lib/prisma";
import {
  getEnabledPaymentMethods,
  SYSTEM_SETTINGS_SELECT,
} from "@/lib/settings/system-settings";

export const instant = false;

export default function PointOfSalePage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Point of Sale
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Complete sales by any enabled payment method, deduct finished-goods stock,
          and track each receipt.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading point of sale...</p>}>
        <PointOfSaleData />
      </Suspense>
    </div>
  );
}

async function PointOfSaleData() {
  await connection();

  const [cashSession, products, sales, settings] = await Promise.all([
    prisma.cashSession.findFirst({
      where: { status: "OPEN" },
      orderBy: { openedAt: "desc" },
      select: { id: true },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        sku: true,
        name: true,
        size: true,
        sellingPrice: true,
        inventoryItem: {
          select: { isActive: true, type: true, currentStock: true, unit: { select: { symbol: true } } },
        },
      },
    }),
    prisma.sale.findMany({
      where: { status: { in: ["COMPLETED", "REVERSED"] } },
      orderBy: { saleDate: "desc" },
      take: 20,
      select: {
        id: true,
        receiptNumber: true,
        saleDate: true,
        totalAmount: true,
        status: true,
        items: { select: { id: true } },
        payments: { select: { method: true }, take: 1 },
      },
    }),
    prisma.businessSettings.findUniqueOrThrow({
      where: { id: "default" },
      select: SYSTEM_SETTINGS_SELECT,
    }),
  ]);

  return (
    <PointOfSale
      checkoutRequestKey={randomUUID()}
      hasOpenSession={Boolean(cashSession)}
      enabledPaymentMethods={getEnabledPaymentMethods(settings)}
      products={products.flatMap((product) => {
        const inventoryItem = product.inventoryItem;
        if (
          !inventoryItem?.isActive ||
          inventoryItem.type !== "FINISHED_GOOD" ||
          !inventoryItem.currentStock.greaterThan(0)
        ) {
          return [];
        }

        return [
          {
            id: product.id,
            sku: product.sku,
            name: product.name,
            size: product.size,
            sellingPrice: product.sellingPrice.toString(),
            stock: inventoryItem.currentStock.toString(),
            unit: inventoryItem.unit.symbol,
          },
        ];
      })}
      recentSales={sales.map((sale) => ({
        ...sale,
        saleDate: formatKampalaDateTime(sale.saleDate),
        totalAmount: sale.totalAmount.toString(),
        status: sale.status,
        itemCount: sale.items.length,
        paymentMethod: sale.payments[0]?.method ?? "CASH",
        reversalRequestKey: randomUUID(),
      }))}
    />
  );
}
