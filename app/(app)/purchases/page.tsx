import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { PurchaseManager } from "@/components/purchasing/purchase-manager";
import { formatKampalaDateTime } from "@/lib/timezones";
import { prisma } from "@/lib/prisma";
import {
  getEnabledPaymentMethods,
  SYSTEM_SETTINGS_SELECT,
} from "@/lib/settings/system-settings";

export const instant = false;

export default function PurchasesPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Purchasing
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Record supplier purchases, receive stock, and track payments.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading purchasing data...</p>}>
        <PurchaseData />
      </Suspense>
    </div>
  );
}

async function PurchaseData() {
  await connection();

  const [inventory, units, suppliers, cashSession, purchases, settings] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        sku: true,
        currentStock: true,
        averageUnitCost: true,
        unit: { select: { id: true, symbol: true } },
      },
    }),
    prisma.unitOfMeasure.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, symbol: true },
    }),
    prisma.supplier.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        address: true,
        isActive: true,
      },
    }),
    prisma.cashSession.findFirst({
      where: { status: "OPEN" },
      orderBy: { openedAt: "desc" },
      select: { id: true },
    }),
    prisma.purchase.findMany({
      orderBy: { purchaseDate: "desc" },
      take: 20,
      select: {
        id: true,
        purchaseNumber: true,
        purchaseDate: true,
        totalAmount: true,
        amountPaid: true,
        paymentStatus: true,
        supplier: { select: { name: true } },
        items: { select: { id: true } },
        payments: {
          select: { paymentMethod: true },
          orderBy: { paidAt: "asc" },
        },
      },
    }),
    prisma.businessSettings.findUniqueOrThrow({
      where: { id: "default" },
      select: SYSTEM_SETTINGS_SELECT,
    }),
  ]);

  return (
    <PurchaseManager
      requestKeys={{
        purchase: randomUUID(),
        payments: Object.fromEntries(purchases.map((purchase) => [purchase.id, randomUUID()])),
      }}
      inventory={inventory.map((item) => ({
        ...item,
        currentStock: item.currentStock.toString(),
        averageUnitCost: item.averageUnitCost.toString(),
      }))}
      units={units}
      suppliers={suppliers}
      hasOpenSession={Boolean(cashSession)}
      enabledPaymentMethods={getEnabledPaymentMethods(settings)}
      purchases={purchases.map((purchase) => ({
        ...purchase,
        purchaseDate: formatKampalaDateTime(purchase.purchaseDate),
        totalAmount: purchase.totalAmount.toString(),
        amountPaid: purchase.amountPaid.toString(),
        itemCount: purchase.items.length,
        supplierName: purchase.supplier?.name ?? "No supplier",
        paymentMethods: purchase.payments.map((payment) => payment.paymentMethod),
      }))}
    />
  );
}
