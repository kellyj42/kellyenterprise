import { Suspense } from "react";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";

export const instant = false;

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F9FB]" />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  const cookieStore = await cookies();
  const savedTheme = cookieStore.get("theme-preference")?.value;
  const theme = savedTheme === "dark" ? "dark" : "light";

  const [inventoryItems, unpaidPurchases, systemSettings] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        currentStock: true,
        reorderLevel: true,
        unit: { select: { symbol: true } },
      },
    }),
    prisma.purchase.findMany({
      where: { paymentStatus: { in: ["UNPAID", "PARTIAL"] } },
      orderBy: { purchaseDate: "desc" },
      select: {
        id: true,
        purchaseNumber: true,
        totalAmount: true,
        amountPaid: true,
        supplier: { select: { name: true } },
      },
    }),
    prisma.businessSettings.findUniqueOrThrow({
      where: { id: "default" },
      select: { monitorEnabled: true },
    }),
  ]);
  const lowStockItems = inventoryItems.filter(
    (item) =>
      Number(item.currentStock.toString()) <=
      Number(item.reorderLevel.toString())
  );
  const purchasesWithBalance = unpaidPurchases
    .map((purchase) => ({
      id: purchase.id,
      purchaseNumber: purchase.purchaseNumber,
      supplierName: purchase.supplier?.name ?? "No supplier",
      amountOwed: (
        Number(purchase.totalAmount.toString()) -
        Number(purchase.amountPaid.toString())
      ).toFixed(2),
    }))
    .filter((purchase) => Number(purchase.amountOwed) > 0);
  const notificationFingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        lowStock: lowStockItems.map((item) => ({
          id: item.id,
          stock: item.currentStock.toString(),
          reorderLevel: item.reorderLevel.toString(),
        })),
        unpaidPurchases: purchasesWithBalance.map((purchase) => ({
          id: purchase.id,
          amountOwed: purchase.amountOwed,
        })),
      })
    )
    .digest("hex");

  return (
    <AppShell
      ownerName={session.name}
      ownerEmail={session.email}
      ownerRole={session.role}
      monitorEnabled={systemSettings.monitorEnabled}
      notifications={{
        fingerprint: notificationFingerprint,
        lowStock: {
          count: lowStockItems.length,
          items: lowStockItems.slice(0, 3).map((item) => ({
            id: item.id,
            name: item.name,
            currentStock: item.currentStock.toString(),
            unit: item.unit.symbol,
          })),
        },
        unpaidPurchases: {
          count: purchasesWithBalance.length,
          outstandingAmount: purchasesWithBalance.reduce(
            (total, purchase) => total + Number(purchase.amountOwed),
            0
          ),
          purchases: purchasesWithBalance.slice(0, 3),
        },
      }}
      initialTheme={theme}
      clearedNotificationFingerprint={
        cookieStore.get("cleared-notifications")?.value ===
        notificationFingerprint
          ? notificationFingerprint
          : null
      }
    >
      {children}
    </AppShell>
  );
}