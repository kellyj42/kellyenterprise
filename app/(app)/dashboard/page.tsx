import { Suspense } from "react";
import { connection } from "next/server";
import { Prisma } from "../../../generated/prisma/client";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { formatKampalaDate, getKampalaDayRangeUtc } from "@/lib/timezones";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Loading dashboard...</p>}>
      <DashboardData />
    </Suspense>
  );
}

function businessDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kampala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function dateOffset(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

async function DashboardData() {
  await connection();
  const today = businessDate(new Date());
  const { startUtc: todayStart, endUtc: todayEnd } =
    getKampalaDayRangeUtc(today);
  const cashSession = await prisma.cashSession.findFirst({
    where: { status: "OPEN" },
    orderBy: { openedAt: "desc" },
    select: {
      id: true,
      openedAt: true,
      openingBalance: true,
      expectedClosingCash: true,
    },
  });

  const [salesToday, expensesToday, purchasesToday, productionToday, inventory, sales, expenses, purchases, productionBatches, cashMovements, journalLinesToday, weeklyAggregates] =
    await Promise.all([
      prisma.sale.aggregate({
        where: {
          status: "COMPLETED",
          saleDate: { gte: todayStart, lte: todayEnd },
        },
        _sum: { totalAmount: true, totalCogs: true },
        _count: { _all: true },
      }),
      prisma.expense.aggregate({
        where: { expenseDate: { gte: todayStart, lte: todayEnd } },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.purchase.count({
        where: { purchaseDate: { gte: todayStart, lte: todayEnd } },
      }),
      prisma.productionBatch.count({
        where: { productionDate: { gte: todayStart, lte: todayEnd } },
      }),
      prisma.inventoryItem.findMany({
        where: { isActive: true },
        orderBy: [{ currentStock: "asc" }, { name: "asc" }],
        take: 5,
        select: {
          id: true,
          sku: true,
          name: true,
          currentStock: true,
          reorderLevel: true,
          unit: { select: { symbol: true } },
        },
      }),
      prisma.sale.findMany({
        where: {
          status: "COMPLETED",
          saleDate: { gte: todayStart, lte: todayEnd },
        },
        orderBy: { saleDate: "desc" },
        take: 6,
        select: {
          id: true,
          receiptNumber: true,
          saleDate: true,
          totalAmount: true,
          items: { select: { productName: true }, take: 3 },
        },
      }),
      prisma.expense.findMany({
        where: { expenseDate: { gte: todayStart, lte: todayEnd } },
        orderBy: { expenseDate: "desc" },
        take: 6,
        select: {
          id: true,
          expenseNumber: true,
          description: true,
          expenseDate: true,
          amount: true,
        },
      }),
      prisma.purchase.findMany({
        where: { purchaseDate: { gte: todayStart, lte: todayEnd } },
        orderBy: { purchaseDate: "desc" },
        take: 6,
        select: {
          id: true,
          purchaseNumber: true,
          purchaseDate: true,
          totalAmount: true,
        },
      }),
      prisma.productionBatch.findMany({
        where: { productionDate: { gte: todayStart, lte: todayEnd } },
        orderBy: { productionDate: "desc" },
        take: 6,
        select: {
          id: true,
          batchNumber: true,
          productionDate: true,
          actualQty: true,
          totalBatchCost: true,
          product: { select: { name: true, size: true } },
        },
      }),
      cashSession
        ? prisma.cashMovement.findMany({
            where: {
              cashSessionId: cashSession.id,
              createdAt: { gte: todayStart, lte: todayEnd },
            },
            select: { type: true, amount: true },
          })
        : Promise.resolve([]),
      prisma.journalLine.findMany({
        where: {
          journalEntry: {
            is: {
              status: { in: ["POSTED", "REVERSED"] },
              entryDate: { gte: todayStart, lte: todayEnd },
            },
          },
          account: { code: { in: ["4000", "4100", "5000", "6000", "6100"] } },
        },
        select: {
          debit: true,
          credit: true,
          account: { select: { code: true } },
        },
      }),
      Promise.all(
        Array.from({ length: 7 }, (_, index) => {
          const date = dateOffset(today, index - 6);
          const range = getKampalaDayRangeUtc(date);
          return prisma.sale.aggregate({
            where: {
              status: "COMPLETED",
              saleDate: { gte: range.startUtc, lte: range.endUtc },
            },
            _sum: { totalAmount: true },
          }).then((aggregate) => ({
            date,
            total: aggregate._sum.totalAmount ?? new Prisma.Decimal(0),
          }));
        })
      ),
    ]);

  const revenue = salesToday._sum.totalAmount ?? new Prisma.Decimal(0);
  const expensesAmount = expensesToday._sum.amount ?? new Prisma.Decimal(0);
  const ledgerBalances = new Map<string, Prisma.Decimal>();
  for (const line of journalLinesToday) {
    const balance = ledgerBalances.get(line.account.code) ?? new Prisma.Decimal(0);
    const amount =
      line.account.code === "4000" || line.account.code === "4100"
        ? line.credit.minus(line.debit)
        : line.debit.minus(line.credit);
    ledgerBalances.set(line.account.code, balance.plus(amount));
  }
  const profit = ["4000", "4100", "5000", "6000", "6100"].reduce(
    (total, code) => total.plus(ledgerBalances.get(code) ?? 0),
    new Prisma.Decimal(0)
  );
  const weeklyTotal = weeklyAggregates.reduce(
    (total, day) => total.plus(day.total),
    new Prisma.Decimal(0)
  );
  const maxDailySales = Math.max(
    0,
    ...weeklyAggregates.map((day) => Number(day.total))
  );
  const weeklySales = weeklyAggregates.map((day) => ({
    day: new Intl.DateTimeFormat("en-UG", {
      timeZone: "Africa/Kampala",
      weekday: "short",
    }).format(new Date(`${day.date}T12:00:00+03:00`)),
    amount:
      maxDailySales === 0
        ? 0
        : Math.max(4, Math.round((Number(day.total) / maxDailySales) * 100)),
    total: day.total.toString(),
  }));
  const recentTransactions = [
    ...sales.map((sale) => ({
      id: sale.id,
      reference: sale.receiptNumber,
      description: sale.items.map((item) => item.productName).join(", "),
      time: sale.saleDate,
      type: "Sale" as const,
      amount: sale.totalAmount.toString(),
    })),
    ...expenses.map((expense) => ({
      id: expense.id,
      reference: expense.expenseNumber,
      description: expense.description,
      time: expense.expenseDate,
      type: "Expense" as const,
      amount: expense.amount.toString(),
    })),
    ...purchases.map((purchase) => ({
      id: purchase.id,
      reference: purchase.purchaseNumber,
      description: "Inventory purchase recorded",
      time: purchase.purchaseDate,
      type: "Purchase" as const,
      amount: purchase.totalAmount.toString(),
    })),
    ...productionBatches.map((batch) => ({
      id: batch.id,
      reference: batch.batchNumber,
      description: `Produced ${batch.actualQty.toString()} · ${
        [batch.product.name, batch.product.size].filter(Boolean).join(" ")
      }`,
      time: batch.productionDate,
      type: "Production" as const,
      amount: batch.totalBatchCost.toString(),
    })),
  ]
    .sort((left, right) => right.time.getTime() - left.time.getTime())
    .slice(0, 10)
    .map((transaction) => ({
      ...transaction,
      time: new Intl.DateTimeFormat("en-UG", {
        timeZone: "Africa/Kampala",
        hour: "2-digit",
        minute: "2-digit",
      }).format(transaction.time),
    }));

  const salesIn = cashMovements
    .filter((movement) => movement.type === "SALE_IN")
    .reduce(
      (total, movement) => total.plus(movement.amount),
      new Prisma.Decimal(0)
    );
  const cashOut = cashMovements
    .filter((movement) => movement.amount.isNegative())
    .reduce(
      (total, movement) => total.plus(movement.amount.abs()),
      new Prisma.Decimal(0)
    );

  return (
    <DashboardView
      formattedToday={formatKampalaDate(todayStart)}
      stats={{
        revenue: revenue.toString(),
        profit: profit.toString(),
        expenses: expensesAmount.toString(),
        transactions:
          salesToday._count._all +
          expensesToday._count._all +
          purchasesToday +
          productionToday,
      }}
      cashSession={
        cashSession
          ? {
              openedAt: new Intl.DateTimeFormat("en-UG", {
                timeZone: "Africa/Kampala",
                hour: "2-digit",
                minute: "2-digit",
              }).format(cashSession.openedAt),
              openingBalance: cashSession.openingBalance.toString(),
              expectedClosingCash: cashSession.expectedClosingCash.toString(),
            }
          : null
      }
      cashToday={{
        salesIn: salesIn.toString(),
        cashOut: cashOut.toString(),
      }}
      weeklySales={weeklySales}
      weeklySalesTotal={weeklyTotal.toString()}
      inventory={inventory.map((item) => ({
        id: item.id,
        sku: item.sku,
        name: item.name,
        stock: item.currentStock.toString(),
        reorderLevel: item.reorderLevel.toString(),
        unit: item.unit.symbol,
      }))}
      recentTransactions={recentTransactions}
    />
  );
}
