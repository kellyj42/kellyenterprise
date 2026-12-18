import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getKampalaDayRangeUtc } from "@/lib/timezones";

export type MonitorPeriod = "today" | "this_week" | "this_month";

function getKampalaPeriodRange(period: MonitorPeriod) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kampala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [year, month, day] = today.split("-").map(Number);
  const todayUtc = Date.UTC(year, month - 1, day);
  let firstDay = today;

  if (period === "this_week") {
    const weekday = new Date(todayUtc).getUTCDay();
    const mondayOffset = (weekday + 6) % 7;
    firstDay = new Date(todayUtc - mondayOffset * 86_400_000)
      .toISOString()
      .slice(0, 10);
  } else if (period === "this_month") {
    firstDay = `${today.slice(0, 7)}-01`;
  }

  return {
    from: firstDay,
    to: today,
    startUtc: getKampalaDayRangeUtc(firstDay).startUtc,
    endUtc: getKampalaDayRangeUtc(today).endUtc,
  };
}

function decimal(value: Prisma.Decimal | null | undefined): Prisma.Decimal {
  return value ?? new Prisma.Decimal(0);
}

function toWholeUgx(value: Prisma.Decimal | null | undefined): string {
  return decimal(value)
    .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
    .toFixed(0);
}

export async function getBusinessSummary(period: MonitorPeriod) {
  const range = getKampalaPeriodRange(period);
  const dateFilter = { gte: range.startUtc, lte: range.endUtc };
  const [sales, expenses, purchases, production] = await Promise.all([
    prisma.sale.aggregate({
      where: { status: "COMPLETED", saleDate: dateFilter },
      _sum: { totalAmount: true, totalCogs: true },
      _count: { _all: true },
    }),
    prisma.expense.aggregate({
      where: { expenseDate: dateFilter },
      _sum: { amount: true },
    }),
    prisma.purchase.aggregate({
      where: { purchaseDate: dateFilter },
      _sum: { totalAmount: true, amountPaid: true },
      _count: { _all: true },
    }),
    prisma.productionBatch.aggregate({
      where: { productionDate: dateFilter },
      _sum: {
        plannedQty: true,
        actualQty: true,
        totalBatchCost: true,
      },
      _count: { _all: true },
    }),
  ]);
  const salesUgx = decimal(sales._sum.totalAmount).toDecimalPlaces(
    0,
    Prisma.Decimal.ROUND_HALF_UP
  );
  const costOfGoodsSoldUgx = decimal(sales._sum.totalCogs).toDecimalPlaces(
    0,
    Prisma.Decimal.ROUND_HALF_UP
  );
  const grossProfitUgx = salesUgx.minus(costOfGoodsSoldUgx);
  const operatingExpensesUgx = decimal(expenses._sum.amount).toDecimalPlaces(
    0,
    Prisma.Decimal.ROUND_HALF_UP
  );
  const plannedOutput = Number(production._sum.plannedQty?.toString() ?? 0);
  const actualOutput = Number(production._sum.actualQty?.toString() ?? 0);

  return {
    period,
    timezone: "Africa/Kampala",
    from: range.from,
    through: range.to,
    salesCount: sales._count._all,
    salesRevenueUgx: salesUgx.toFixed(0),
    costOfGoodsSoldUgx: costOfGoodsSoldUgx.toFixed(0),
    grossProfitUgx: grossProfitUgx.toFixed(0),
    operatingExpensesUgx: operatingExpensesUgx.toFixed(0),
    operatingProfitBeforeOtherCostsUgx: grossProfitUgx
      .minus(operatingExpensesUgx)
      .toFixed(0),
    purchaseCount: purchases._count._all,
    purchasesRecordedUgx: toWholeUgx(purchases._sum.totalAmount),
    supplierPaymentsRecordedUgx: toWholeUgx(purchases._sum.amountPaid),
    productionBatchCount: production._count._all,
    productionCostUgx: toWholeUgx(production._sum.totalBatchCost),
    plannedOutputQty: plannedOutput,
    actualOutputQty: actualOutput,
    outputVarianceQty: Number((actualOutput - plannedOutput).toFixed(4)),
  };
}

export async function getLowStockItems() {
  const inventory = await prisma.inventoryItem.findMany({
    where: { isActive: true },
    orderBy: [{ currentStock: "asc" }, { name: "asc" }],
    select: {
      id: true,
      sku: true,
      name: true,
      type: true,
      currentStock: true,
      reorderLevel: true,
      unit: { select: { symbol: true } },
    },
  });
  const lowStock = inventory.filter(
    (item) =>
      Number(item.currentStock.toString()) <=
      Number(item.reorderLevel.toString())
  );

  return {
    totalItemsAtOrBelowReorderLevel: lowStock.length,
    outOfStockCount: lowStock.filter(
      (item) => Number(item.currentStock.toString()) <= 0
    ).length,
    items: lowStock.slice(0, 15).map((item) => ({
      sku: item.sku,
      name: item.name,
      type: item.type,
      currentStock: Number(item.currentStock.toString()),
      reorderLevel: Number(item.reorderLevel.toString()),
      unit: item.unit.symbol,
    })),
    listLimitedTo: 15,
  };
}

export async function getSupplierBalances() {
  const balances = await prisma.purchase.groupBy({
    by: ["supplierId"],
    where: { paymentStatus: { in: ["UNPAID", "PARTIAL"] } },
    _sum: { totalAmount: true, amountPaid: true },
    _count: { _all: true },
  });
  const supplierIds = balances.flatMap((balance) =>
    balance.supplierId ? [balance.supplierId] : []
  );
  const suppliers = await prisma.supplier.findMany({
    where: { id: { in: supplierIds } },
    select: { id: true, name: true },
  });
  const supplierNames = new Map(
    suppliers.map((supplier) => [supplier.id, supplier.name])
  );
  const rows = balances
    .map((balance) => {
      const owedUgx = decimal(balance._sum.totalAmount).minus(
        decimal(balance._sum.amountPaid)
      );
      return {
        supplierName: balance.supplierId
          ? (supplierNames.get(balance.supplierId) ?? "Unknown supplier")
          : "No supplier assigned",
        outstandingUgx: owedUgx,
        purchaseCount: balance._count._all,
      };
    })
    .filter((balance) => balance.outstandingUgx.greaterThan(0))
    .sort((a, b) => b.outstandingUgx.comparedTo(a.outstandingUgx));

  return {
    totalOutstandingUgx: toWholeUgx(
      rows.reduce(
        (total, balance) => total.plus(balance.outstandingUgx),
        new Prisma.Decimal(0)
      )
    ),
    suppliersOwedCount: rows.length,
    balances: rows.slice(0, 20).map((balance) => ({
      supplierName: balance.supplierName,
      outstandingUgx: toWholeUgx(balance.outstandingUgx),
      purchaseCount: balance.purchaseCount,
    })),
    listLimitedTo: 20,
  };
}

export async function getOpenCashSession() {
  const session = await prisma.cashSession.findFirst({
    where: { status: "OPEN" },
    orderBy: { openedAt: "desc" },
    select: {
      sessionDate: true,
      openedAt: true,
      openingBalance: true,
      expectedClosingCash: true,
    },
  });

  if (!session) return { hasOpenSession: false };

  return {
    hasOpenSession: true,
    sessionDate: new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Kampala",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(session.sessionDate),
    openedAtKampala: new Intl.DateTimeFormat("en-UG", {
      timeZone: "Africa/Kampala",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(session.openedAt),
    openingFloatUgx: toWholeUgx(session.openingBalance),
    expectedClosingCashUgx: toWholeUgx(session.expectedClosingCash),
  };
}
