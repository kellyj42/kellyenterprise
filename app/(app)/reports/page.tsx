import { connection } from "next/server";
import { Prisma } from "../../../generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { SectionJump } from "@/components/ui/section-jump";
import { formatUGX } from "@/lib/currency";
import {
  formatKampalaDateTime,
  getKampalaDayRangeUtc,
} from "@/lib/timezones";
import { prisma } from "@/lib/prisma";
import { getPreviousMonthPeriod } from "@/lib/reports/period";

export const instant = false;

type SearchParams = Promise<{
  from?: string | string[];
  to?: string | string[];
}>;

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function currentBusinessDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kampala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getDateParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function sumDecimals(values: Array<Prisma.Decimal | null | undefined>) {
  return values.reduce<Prisma.Decimal>(
    (total, value) => total.plus(value ?? new Prisma.Decimal(0)),
    new Prisma.Decimal(0)
  );
}

function StatementRow({ label, amount }: { label: string; amount: Prisma.Decimal }) {
  return <div className="flex justify-between gap-4 py-2 text-sm"><span className="text-gray-700">{label}</span><span className="font-semibold tabular-nums">{formatUGX(amount.toString())}</span></div>;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const params = await searchParams;
  const today = currentBusinessDate();
  const defaultFrom = `${today.slice(0, 7)}-01`;
  const requestedFrom = getDateParam(params.from);
  const requestedTo = getDateParam(params.to);
  const validFrom = requestedFrom === undefined || isIsoDate(requestedFrom);
  const validTo = requestedTo === undefined || isIsoDate(requestedTo);
  const from = validFrom ? requestedFrom ?? defaultFrom : defaultFrom;
  const to = validTo ? requestedTo ?? today : today;
  const validOrder = from <= to;
  const startDate = validOrder ? from : defaultFrom;
  const endDate = validOrder ? to : today;
  const range = {
    gte: getKampalaDayRangeUtc(startDate).startUtc,
    lte: getKampalaDayRangeUtc(endDate).endUtc,
  };
  const previousPeriod = getPreviousMonthPeriod({
    from: startDate,
    to: endDate,
  });
  const previousRange = {
    gte: getKampalaDayRangeUtc(previousPeriod.from).startUtc,
    lte: getKampalaDayRangeUtc(previousPeriod.to).endUtc,
  };
  const periodError =
    !validFrom || !validTo
      ? "Enter dates in YYYY-MM-DD format."
      : !validOrder
        ? "The start date must be on or before the end date."
        : null;

  const [
    sales,
    previousSales,
    purchases,
    outstandingPurchases,
    supplierBalances,
    suppliers,
    expenses,
    previousExpenses,
    production,
    cashMovementGroups,
    previousOwnerMovements,
    inventoryItems,
    expenseGroups,
    expenseCategories,
    productSales,
    journalGroups,
    previousJournalGroups,
    recentJournalEntries,
    recentExpenses,
    legacySales,
    openCashSession,
    latestClosedCashSession,
  ] =
    await Promise.all([
      prisma.sale.aggregate({
        where: { status: "COMPLETED", saleDate: range },
        _sum: { totalAmount: true, totalCogs: true },
        _count: { _all: true },
      }),
      prisma.sale.aggregate({
        where: { status: "COMPLETED", saleDate: previousRange },
        _sum: { totalAmount: true, totalCogs: true },
        _count: { _all: true },
      }),
      prisma.purchase.aggregate({
        where: { purchaseDate: range },
        _sum: { totalAmount: true, amountPaid: true },
        _count: { _all: true },
      }),
      prisma.purchase.aggregate({
        where: { paymentStatus: { in: ["UNPAID", "PARTIAL"] } },
        _sum: { totalAmount: true, amountPaid: true },
        _count: { _all: true },
      }),
      prisma.purchase.groupBy({
        by: ["supplierId"],
        where: { paymentStatus: { in: ["UNPAID", "PARTIAL"] } },
        _sum: { totalAmount: true, amountPaid: true },
      }),
      prisma.supplier.findMany({
        select: { id: true, name: true },
      }),
      prisma.expense.aggregate({
        where: { expenseDate: range },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.expense.aggregate({
        where: { expenseDate: previousRange },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.productionBatch.aggregate({
        where: { productionDate: range },
        _sum: { actualQty: true, totalBatchCost: true },
        _count: { _all: true },
      }),
      prisma.cashMovement.groupBy({
        by: ["type"],
        where: { createdAt: range },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.cashMovement.groupBy({
        by: ["type"],
        where: {
          createdAt: previousRange,
          type: { in: ["OWNER_CONTRIBUTION", "OWNER_WITHDRAWAL"] },
        },
        _sum: { amount: true },
      }),
      prisma.inventoryItem.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          currentStock: true,
          reorderLevel: true,
          averageUnitCost: true,
          unit: { select: { symbol: true } },
        },
      }),
      prisma.expense.groupBy({
        by: ["expenseCategoryId"],
        where: { expenseDate: range },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.expenseCategory.findMany({
        select: { id: true, name: true },
      }),
      prisma.saleItem.groupBy({
        by: ["productName"],
        where: {
          sale: {
            is: { status: "COMPLETED", saleDate: range },
          },
        },
        _sum: { quantity: true, lineTotal: true },
        orderBy: { _sum: { lineTotal: "desc" } },
        take: 10,
      }),
      prisma.journalLine.groupBy({
        by: ["accountId"],
        where: {
          journalEntry: {
            is: { status: { in: ["POSTED", "REVERSED"] }, entryDate: range },
          },
        },
        _sum: { debit: true, credit: true },
      }),
      prisma.journalLine.groupBy({
        by: ["accountId"],
        where: {
          journalEntry: {
            is: { status: { in: ["POSTED", "REVERSED"] }, entryDate: previousRange },
          },
        },
        _sum: { debit: true, credit: true },
      }),
      prisma.journalEntry.findMany({
        where: { status: { in: ["POSTED", "REVERSED"] }, entryDate: range },
        orderBy: { entryDate: "desc" },
        take: 12,
        select: {
          id: true,
          entryNumber: true,
          entryDate: true,
          description: true,
          sourceType: true,
          lines: { select: { debit: true, credit: true } },
        },
      }),
      prisma.expense.findMany({
        where: { expenseDate: range },
        orderBy: { expenseDate: "desc" },
        take: 12,
        select: {
          id: true,
          expenseNumber: true,
          description: true,
          amount: true,
          expenseDate: true,
          category: { select: { name: true } },
        },
      }),
      prisma.sale.count({
        where: {
          status: "COMPLETED",
          saleDate: range,
          saleJournalEntryId: null,
        },
      }),
      prisma.cashSession.findFirst({
        where: { status: "OPEN" },
        orderBy: { openedAt: "desc" },
        select: { expectedClosingCash: true, openedAt: true },
      }),
      prisma.cashSession.findFirst({
        where: { status: "CLOSED" },
        orderBy: { closedAt: "desc" },
        select: {
          expectedClosingCash: true,
          actualCashCount: true,
          closedAt: true,
        },
      }),
    ]);

  const accountIds = [...new Set([
    ...journalGroups.map((group) => group.accountId),
    ...previousJournalGroups.map((group) => group.accountId),
  ])];
  const accounts = accountIds.length
    ? await prisma.account.findMany({
        where: { id: { in: accountIds } },
        orderBy: { code: "asc" },
        select: { id: true, code: true, name: true, type: true },
      })
    : [];
  const accountById = new Map(accounts.map((account) => [account.id, account]));
  const statementAccounts = await prisma.account.findMany({
    where: { isActive: true }, orderBy: { code: "asc" },
    select: { id: true, code: true, name: true, type: true },
  });
  const [salesBySize, stockMovements, productionConsumption, salesTimeline, cashLedgerLines] = await Promise.all([
    prisma.saleItem.groupBy({ by: ["productSize"], where: { sale: { is: { status: "COMPLETED", saleDate: range } } }, _sum: { quantity: true, lineTotal: true }, orderBy: { _sum: { lineTotal: "desc" } } }),
    prisma.stockMovement.groupBy({ by: ["type"], where: { createdAt: range }, _sum: { quantityChange: true, totalCost: true }, _count: { _all: true } }),
    prisma.productionConsumption.groupBy({ by: ["inventoryItemId"], where: { productionBatch: { is: { productionDate: range } } }, _sum: { actualQty: true, totalCost: true } }),
    prisma.sale.findMany({ where: { status: "COMPLETED", saleDate: range }, select: { saleDate: true, totalAmount: true } }),
    prisma.journalLine.findMany({ where: { journalEntry: { is: { status: { in: ["POSTED", "REVERSED"] }, entryDate: range } }, account: { code: { in: ["1000", "1010", "1020", "1030", "1040"] } } }, select: { debit: true, credit: true, journalEntry: { select: { sourceType: true, description: true } } } }),
  ]);
  const salesByDay = new Map<string, Prisma.Decimal>();
  for (const sale of salesTimeline) {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala", year: "numeric", month: "2-digit", day: "2-digit" }).format(sale.saleDate);
    salesByDay.set(day, (salesByDay.get(day) ?? new Prisma.Decimal(0)).plus(sale.totalAmount));
  }
  const salesByWeek = new Map<string, Prisma.Decimal>();
  const salesByMonth = new Map<string, Prisma.Decimal>();
  for (const [day, amount] of salesByDay) {
    const date = new Date(`${day}T00:00:00Z`);
    const monday = new Date(date);
    monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    const week = monday.toISOString().slice(0, 10);
    const month = day.slice(0, 7);
    salesByWeek.set(week, (salesByWeek.get(week) ?? new Prisma.Decimal(0)).plus(amount));
    salesByMonth.set(month, (salesByMonth.get(month) ?? new Prisma.Decimal(0)).plus(amount));
  }
  const consumedItemIds = productionConsumption.map((row) => row.inventoryItemId);
  const consumedItems = consumedItemIds.length ? await prisma.inventoryItem.findMany({ where: { id: { in: consumedItemIds } }, select: { id: true, name: true } }) : [];
  const consumedItemById = new Map(consumedItems.map((item) => [item.id, item.name]));
  const throughDateLines = await prisma.journalLine.groupBy({
    by: ["accountId"],
    where: { journalEntry: { is: { status: { in: ["POSTED", "REVERSED"] }, entryDate: { lte: getKampalaDayRangeUtc(endDate).endUtc } } } },
    _sum: { debit: true, credit: true },
  });
  const statementBalances = new Map(throughDateLines.map((group) => [
    group.accountId,
    (group._sum.debit ?? new Prisma.Decimal(0)).minus(group._sum.credit ?? new Prisma.Decimal(0)),
  ]));
  const normalBalance = (account: (typeof statementAccounts)[number]) => {
    const raw = statementBalances.get(account.id) ?? new Prisma.Decimal(0);
    return ["LIABILITY", "EQUITY", "INCOME"].includes(account.type) ? raw.negated() : raw;
  };
  const balanceByType = (type: string) => statementAccounts
    .filter((account) => account.type === type)
    .reduce((sum, account) => sum.plus(normalBalance(account)), new Prisma.Decimal(0));
  const assets = balanceByType("ASSET");
  const liabilities = balanceByType("LIABILITY");
  const capital = balanceByType("EQUITY");
  const retainedEarnings = balanceByType("INCOME")
    .minus(balanceByType("CONTRA_REVENUE"))
    .minus(balanceByType("EXPENSE"));
  const equityTotal = capital.plus(retainedEarnings);
  const cashAccountIds = statementAccounts.filter((account) => account.code.startsWith("10")).map((account) => account.id);
  const cashAtEnd = cashAccountIds.reduce((sum, id) => sum.plus(statementBalances.get(id) ?? new Prisma.Decimal(0)), new Prisma.Decimal(0));
  const actualCashFlow = cashLedgerLines.reduce((sum, line) => sum.plus(line.debit).minus(line.credit), new Prisma.Decimal(0));
  const financingCashFlow = cashLedgerLines.filter((line) => line.journalEntry.description.includes("OWNER CONTRIBUTION") || line.journalEntry.description.includes("OWNER WITHDRAWAL")).reduce((sum, line) => sum.plus(line.debit).minus(line.credit), new Prisma.Decimal(0));
  const investingCashFlow = cashLedgerLines.filter((line) => line.journalEntry.sourceType === "EQUIPMENT_PURCHASE").reduce((sum, line) => sum.plus(line.debit).minus(line.credit), new Prisma.Decimal(0));
  const operatingCashFlow = actualCashFlow.minus(financingCashFlow).minus(investingCashFlow);
  const priorDate = new Date(getKampalaDayRangeUtc(startDate).startUtc.getTime() - 1);
  const openingCashLines = await prisma.journalLine.findMany({ where: { journalEntry: { is: { status: { in: ["POSTED", "REVERSED"] }, entryDate: { lte: priorDate } } }, account: { code: { in: ["1000", "1010", "1020", "1030", "1040"] } } }, select: { debit: true, credit: true } });
  const openingCash = openingCashLines.reduce((sum, line) => sum.plus(line.debit).minus(line.credit), new Prisma.Decimal(0));
  const categoryById = new Map(
    expenseCategories.map((category) => [category.id, category.name])
  );
  const supplierById = new Map(suppliers.map((supplier) => [supplier.id, supplier.name]));
  const supplierOutstanding = supplierBalances
    .map((group) => ({
      id: group.supplierId ?? "unassigned",
      name: group.supplierId
        ? supplierById.get(group.supplierId) ?? "Unknown supplier"
        : "Supplier not recorded",
      balance: (group._sum.totalAmount ?? new Prisma.Decimal(0)).minus(
        group._sum.amountPaid ?? new Prisma.Decimal(0)
      ),
    }))
    .filter((group) => group.balance.greaterThan(0))
    .sort((left, right) => right.balance.comparedTo(left.balance));
  const accountBalance = (
    groups: typeof journalGroups,
    code: string,
    normal: "DEBIT" | "CREDIT"
  ) => groups.reduce((total, group) => {
    if (accountById.get(group.accountId)?.code !== code) return total;
    const debit = group._sum.debit ?? new Prisma.Decimal(0);
    const credit = group._sum.credit ?? new Prisma.Decimal(0);
    return total.plus(normal === "DEBIT" ? debit.minus(credit) : credit.minus(debit));
  }, new Prisma.Decimal(0));
  const revenue = accountBalance(journalGroups, "4000", "CREDIT")
    .minus(accountBalance(journalGroups, "4100", "DEBIT"));
  const costOfGoods = accountBalance(journalGroups, "5000", "DEBIT");
  const expenseTotal = expenses._sum.amount ?? new Prisma.Decimal(0);
  const grossProfit = revenue.minus(costOfGoods);
  const cashOverShort = accountBalance(journalGroups, "6100", "DEBIT");
  const ledgerOperatingExpenses = accountBalance(journalGroups, "6000", "DEBIT");
  const netProfit = grossProfit.minus(ledgerOperatingExpenses).minus(cashOverShort);
  const previousRevenue = accountBalance(previousJournalGroups, "4000", "CREDIT")
    .minus(accountBalance(previousJournalGroups, "4100", "DEBIT"));
  const previousCostOfGoods = accountBalance(previousJournalGroups, "5000", "DEBIT");
  const previousExpenseTotal =
    previousExpenses._sum.amount ?? new Prisma.Decimal(0);
  const previousNetProfit = previousRevenue
    .minus(previousCostOfGoods)
    .minus(accountBalance(previousJournalGroups, "6000", "DEBIT"))
    .minus(accountBalance(previousJournalGroups, "6100", "DEBIT"));
  const ownerContribution =
    cashMovementGroups.find((group) => group.type === "OWNER_CONTRIBUTION")
      ?._sum.amount ?? new Prisma.Decimal(0);
  const ownerWithdrawal =
    cashMovementGroups
      .find((group) => group.type === "OWNER_WITHDRAWAL")
      ?._sum.amount?.abs() ?? new Prisma.Decimal(0);
  const previousOwnerContribution =
    previousOwnerMovements.find(
      (group) => group.type === "OWNER_CONTRIBUTION"
    )?._sum.amount ?? new Prisma.Decimal(0);
  const previousOwnerWithdrawal =
    previousOwnerMovements
      .find((group) => group.type === "OWNER_WITHDRAWAL")
      ?._sum.amount?.abs() ?? new Prisma.Decimal(0);
  const supplierAmountsOwed = (
    outstandingPurchases._sum.totalAmount ?? new Prisma.Decimal(0)
  ).minus(
    outstandingPurchases._sum.amountPaid ?? new Prisma.Decimal(0)
  );
  const currentCash = openCashSession
    ? openCashSession.expectedClosingCash
    : latestClosedCashSession?.actualCashCount ??
      latestClosedCashSession?.expectedClosingCash ??
      new Prisma.Decimal(0);
  const cashStatus = openCashSession
    ? `Expected cash in open shift · ${formatKampalaDateTime(openCashSession.openedAt)}`
    : latestClosedCashSession?.closedAt
      ? `Last closed shift · ${formatKampalaDateTime(latestClosedCashSession.closedAt)}`
      : "No cash session recorded";
  const inventoryValue = inventoryItems.reduce(
    (total, item) =>
      total.plus(item.currentStock.times(item.averageUnitCost)),
    new Prisma.Decimal(0)
  );
  const lowStockCount = inventoryItems.filter((item) =>
    item.currentStock.lessThanOrEqualTo(item.reorderLevel)
  ).length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Reports
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Review sales, costs, operating expenses, purchasing, and posted ledger activity.
        </p>
      </header>

      <SectionJump sections={[
        { id: "report-filters", label: "Date range" },
        { id: "report-summary", label: "Sales and profit" },
        { id: "report-statements", label: "Balance Sheet and Cash Flow" },
        { id: "report-balances", label: "Account balances" },
        { id: "report-sales-analysis", label: "Sales by date, product size and raw material" },
        { id: "report-low-stock", label: "Low stock" },
        { id: "report-comparison", label: "Previous month comparison" },
        { id: "report-cash-supplier", label: "Cash and supplier balances" },
        { id: "report-expenses-purchases", label: "Expenses and purchases" },
        { id: "report-production-inventory", label: "Production, cash and inventory" },
        { id: "report-top-products", label: "Top products" },
        { id: "report-ledger", label: "Posted ledger activity" },
        { id: "report-recent", label: "Recent expenses and journal entries" },
      ]} />

      <Card id="report-filters">
        <form className="flex flex-wrap items-end gap-3" method="get">
          <div>
            <label
              htmlFor="reportFrom"
              className="mb-1 block text-xs font-semibold text-gray-700"
            >
              From
            </label>
            <input
              id="reportFrom"
              name="from"
              type="date"
              defaultValue={startDate}
              required
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="reportTo"
              className="mb-1 block text-xs font-semibold text-gray-700"
            >
              To
            </label>
            <input
              id="reportTo"
              name="to"
              type="date"
              defaultValue={endDate}
              required
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
          >
            Run report
          </button>
          <p className="text-xs text-gray-500">
            Dates use the Africa/Kampala business timezone.
          </p>
        </form>
        {periodError && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {periodError} Showing {startDate} through {endDate}.
          </p>
        )}
      </Card>

      <section id="report-summary" className="scroll-mt-24 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Sales" value={formatUGX(revenue.toString())} detail={`${sales._count._all} completed sales`} />
        <SummaryCard title="Cost of goods sold" value={formatUGX(costOfGoods.toString())} detail="Cost recorded on completed sales" />
        <SummaryCard title="Operating expenses" value={formatUGX(expenseTotal.toString())} detail={`${expenses._count._all} expenses`} />
        <SummaryCard title="Net profit" value={formatUGX(netProfit.toString())} detail={`Gross profit ${formatUGX(grossProfit.toString())}`} />
      </section>

      <section id="report-statements" className="scroll-mt-24 grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Balance Sheet" description={`Balances through ${endDate}; sourced from posted ledger entries`} />
          <StatementRow label="Total assets" amount={assets} />
          <StatementRow label="Total liabilities" amount={liabilities} />
          <StatementRow label="Owner equity and retained earnings" amount={equityTotal} />
          <div className="mt-3 border-t pt-3"><StatementRow label="Liabilities + equity" amount={liabilities.plus(equityTotal)} /></div>
          {!assets.equals(liabilities.plus(equityTotal)) && <p className="mt-2 text-xs text-amber-700">Ledger balances do not currently reconcile; review opening balances and unposted legacy transactions.</p>}
        </Card>
        <Card>
          <CardHeader title="Cash Flow Summary" description={`${startDate} – ${endDate}; ledger balance cash accounts 1000–1099`} />
          <StatementRow label="Net operating cash flow" amount={operatingCashFlow} />
          <StatementRow label="Net investing cash flow" amount={investingCashFlow} />
          <StatementRow label="Net financing cash flow" amount={financingCashFlow} />
          <div className="mt-3 border-t pt-3"><StatementRow label="Net change in cash" amount={actualCashFlow} /></div>
          <StatementRow label="Cash and cash equivalents at period start" amount={openingCash} />
          <StatementRow label="Cash and cash equivalents at period end" amount={cashAtEnd} />
          <p className="mt-2 text-xs text-gray-500">Cash-flow categories are estimates from source transaction totals; non-cash payments are included in totals until payment-method allocations are represented in the ledger.</p>
        </Card>
      </section>

      <Card id="report-balances">
        <CardHeader title="Account Balances and General Ledger" description={`Cumulative balances through ${endDate}; this period’s debit and credit activity`} />
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b text-xs uppercase text-gray-500"><tr><th className="py-2">Account</th><th className="py-2 text-right">Balance</th><th className="py-2 text-right">Period debits</th><th className="py-2 text-right">Period credits</th></tr></thead><tbody>{statementAccounts.map((account) => { const balance = normalBalance(account); const activity = journalGroups.find((group) => group.accountId === account.id); return <tr key={account.id} className="border-b border-gray-100"><td className="py-2"><span className="mr-2 font-mono text-gray-500">{account.code}</span>{account.name}</td><td className="py-2 text-right">{formatUGX(balance.toString())}</td><td className="py-2 text-right">{formatUGX((activity?._sum.debit ?? new Prisma.Decimal(0)).toString())}</td><td className="py-2 text-right">{formatUGX((activity?._sum.credit ?? new Prisma.Decimal(0)).toString())}</td></tr>; })}</tbody></table></div>
      </Card>

      <section id="report-sales-analysis" className="scroll-mt-24 grid gap-5 xl:grid-cols-3">
        <Card><CardHeader title="Daily, weekly and monthly sales" description={`Completed receipts from ${startDate} through ${endDate}`} />{salesTimeline.length === 0 ? <p className="text-sm text-gray-500">No sales in this period.</p> : <><p className="mb-2 text-xs font-semibold text-gray-600">Daily</p>{[...salesByDay].sort(([a], [b]) => a.localeCompare(b)).slice(-7).map(([period, amount]) => <div key={period} className="flex justify-between py-1 text-sm"><span>{period}</span><strong>{formatUGX(amount.toString())}</strong></div>)}<p className="mb-2 mt-3 text-xs font-semibold text-gray-600">Weekly totals</p>{[...salesByWeek].sort(([a], [b]) => a.localeCompare(b)).map(([period, amount]) => <div key={period} className="flex justify-between py-1 text-sm"><span>Week of {period}</span><strong>{formatUGX(amount.toString())}</strong></div>)}<p className="mb-2 mt-3 text-xs font-semibold text-gray-600">Monthly totals</p>{[...salesByMonth].sort(([a], [b]) => a.localeCompare(b)).map(([period, amount]) => <div key={period} className="flex justify-between py-1 text-sm"><span>{period}</span><strong>{formatUGX(amount.toString())}</strong></div>)}</>}</Card>
        <Card><CardHeader title="Sales by product size" description={`${startDate} – ${endDate}`} />{salesBySize.length ? salesBySize.map((row) => <div key={row.productSize ?? "unsized"} className="flex justify-between border-b py-2 text-sm"><span>{row.productSize ?? "No size recorded"} · {(row._sum.quantity ?? new Prisma.Decimal(0)).toString()} units</span><strong>{formatUGX((row._sum.lineTotal ?? new Prisma.Decimal(0)).toString())}</strong></div>) : <p className="text-sm text-gray-500">No sales in this period.</p>}</Card>
        <Card><CardHeader title="Raw material consumption" description="Production batch consumption during the selected dates" />{productionConsumption.length ? productionConsumption.map((row) => <div key={row.inventoryItemId} className="flex justify-between border-b py-2 text-sm"><span>{consumedItemById.get(row.inventoryItemId) ?? "Inventory item"} · {(row._sum.actualQty ?? new Prisma.Decimal(0)).toString()}</span><strong>{formatUGX((row._sum.totalCost ?? new Prisma.Decimal(0)).toString())}</strong></div>) : <p className="text-sm text-gray-500">No production consumption recorded.</p>}</Card>
        <Card><CardHeader title="Stock movement" description={`${startDate} – ${endDate}; all inventory movement types`} />{stockMovements.length ? stockMovements.map((row) => <div key={row.type} className="flex justify-between border-b py-2 text-sm"><span>{row.type.replaceAll("_", " ")} · {row._count._all}</span><strong>{(row._sum.quantityChange ?? new Prisma.Decimal(0)).toString()} qty / {formatUGX((row._sum.totalCost ?? new Prisma.Decimal(0)).toString())}</strong></div>) : <p className="text-sm text-gray-500">No stock movement in this period.</p>}</Card>
      </section>
      <Card id="report-low-stock"><CardHeader title="Low-stock items" description="Active items at or below their reorder level" />{inventoryItems.filter((item) => item.currentStock.lessThanOrEqualTo(item.reorderLevel)).length ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{inventoryItems.filter((item) => item.currentStock.lessThanOrEqualTo(item.reorderLevel)).map((item) => <div key={item.id} className="rounded-lg bg-amber-50 px-3 py-2 text-sm"><strong>{item.name}</strong><div>{item.currentStock.toString()} {item.unit.symbol} on hand · reorder at {item.reorderLevel.toString()}</div></div>)}</div> : <p className="text-sm text-gray-500">No active items are at or below reorder level.</p>}</Card>

      <Card id="report-comparison">
        <CardHeader
          title="Compared with the previous month"
          description={`${startDate} – ${endDate} compared with ${previousPeriod.from} – ${previousPeriod.to}`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Measure</th>
                <th className="px-4 py-3 text-right font-semibold">Selected dates</th>
                <th className="px-4 py-3 text-right font-semibold">Previous month</th>
                <th className="px-4 py-3 text-right font-semibold">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <ComparisonRow
                label="Sales"
                current={revenue}
                previous={previousRevenue}
              />
              <ComparisonRow
                label="Completed sales"
                current={new Prisma.Decimal(sales._count._all)}
                previous={new Prisma.Decimal(previousSales._count._all)}
                currency={false}
              />
              <ComparisonRow
                label="Cost of goods sold"
                current={costOfGoods}
                previous={previousCostOfGoods}
              />
              <ComparisonRow
                label="Operating expenses"
                current={expenseTotal}
                previous={previousExpenseTotal}
              />
              <ComparisonRow
                label="Estimated net profit"
                current={netProfit}
                previous={previousNetProfit}
              />
              <ComparisonRow
                label="Owner contributions"
                current={ownerContribution}
                previous={previousOwnerContribution}
              />
              <ComparisonRow
                label="Owner withdrawals"
                current={ownerWithdrawal}
                previous={previousOwnerWithdrawal}
              />
            </tbody>
          </table>
        </div>
      </Card>

      <section id="report-cash-supplier" className="scroll-mt-24 grid gap-5 md:grid-cols-3">
        <Card>
          <CardHeader
            title="Cash in till"
            description="Drawer cash only; bank or mobile money balances are not included."
          />
          <Metric label="Available cash" value={formatUGX(currentCash.toString())} />
          <p className="mt-2 text-xs text-gray-500">{cashStatus}</p>
        </Card>
        <Card>
          <CardHeader
            title="Supplier balance owed"
            description="Unpaid and partially paid inventory purchases, across all dates."
          />
          <Metric
            label="Outstanding"
            value={formatUGX(supplierAmountsOwed.toString())}
          />
          <p className="mt-2 text-xs text-gray-500">
            {outstandingPurchases._count._all} purchase
            {outstandingPurchases._count._all === 1 ? "" : "s"} with a balance
          </p>
          {supplierOutstanding.length > 0 && (
            <div className="mt-4 border-t border-gray-100 pt-3">
              <p className="mb-2 text-xs font-semibold text-gray-700">
                Outstanding by supplier
              </p>
              <div className="space-y-2">
                {supplierOutstanding.map((group) => (
                    <div
                      key={group.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="truncate text-gray-700">{group.name}</span>
                      <span className="shrink-0 font-semibold text-gray-900">
                        {formatUGX(group.balance.toString())}
                      </span>
                    </div>
                ))}
              </div>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader
            title="Owner cash movements"
            description={`${startDate} – ${endDate}; tracked separately from sales and expenses.`}
          />
          <Metric
            label="Deposits"
            value={formatUGX(ownerContribution.toString())}
          />
          <Metric
            label="Withdrawals"
            value={formatUGX(ownerWithdrawal.toString())}
          />
        </Card>
      </section>

      {legacySales > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {legacySales} completed sale{legacySales === 1 ? "" : "s"} in this
          period {legacySales === 1 ? "has" : "have"} no linked journal entry.
          Sales and profit figures include those sales; the posted-ledger table
          below only includes journal entries.
        </p>
      )}

      <section id="report-expenses-purchases" className="scroll-mt-24 grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Purchasing summary"
            description="Inventory purchases are assets, not operating expenses."
          />
          <div className="grid grid-cols-3 gap-3">
            <Metric label="Purchases" value={purchases._count._all.toLocaleString("en-UG")} />
            <Metric label="Received value" value={formatUGX((purchases._sum.totalAmount ?? new Prisma.Decimal(0)).toString())} />
            <Metric label="Paid" value={formatUGX((purchases._sum.amountPaid ?? new Prisma.Decimal(0)).toString())} />
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Expenses by category"
            description="Recorded operating costs during this period"
          />
          {expenseGroups.length === 0 ? (
            <p className="py-4 text-sm text-gray-500">No expenses in this period.</p>
          ) : (
            <div className="space-y-3">
              {expenseGroups
                .sort((left, right) =>
                  (categoryById.get(left.expenseCategoryId) ?? "").localeCompare(
                    categoryById.get(right.expenseCategoryId) ?? ""
                  )
                )
                .map((group) => (
                  <div
                    key={group.expenseCategoryId}
                    className="flex items-center justify-between gap-3 border-b border-gray-100 pb-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        {categoryById.get(group.expenseCategoryId) ?? "Other"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {group._count._all} transaction{group._count._all === 1 ? "" : "s"}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-gray-900">
                      {formatUGX((group._sum.amount ?? new Prisma.Decimal(0)).toString())}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </Card>
      </section>

      <section id="report-production-inventory" className="scroll-mt-24 grid gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader
            title="Production"
            description="Batches completed during this period"
          />
          <Metric label="Batches" value={production._count._all.toLocaleString("en-UG")} />
          <Metric
            label="Finished output"
            value={(production._sum.actualQty ?? new Prisma.Decimal(0)).toString()}
          />
          <Metric
            label="Recorded batch cost"
            value={formatUGX((production._sum.totalBatchCost ?? new Prisma.Decimal(0)).toString())}
          />
        </Card>
        <Card>
          <CardHeader
            title="Cash movements"
            description="Net shift movements by type for this period"
          />
          {cashMovementGroups.length === 0 ? (
            <p className="py-2 text-sm text-gray-500">No cash movements in this period.</p>
          ) : (
            <div className="space-y-2">
              {[...cashMovementGroups]
                .sort((left, right) => left.type.localeCompare(right.type))
                .map((group) => (
                  <div key={group.type} className="flex justify-between gap-3">
                    <span className="text-sm text-gray-700">
                      {group.type.replaceAll("_", " ")} ({group._count._all})
                    </span>
                    <span className="text-sm font-semibold text-gray-900">
                      {formatUGX((group._sum.amount ?? new Prisma.Decimal(0)).toString())}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </Card>
        <Card>
          <CardHeader
            title="Current inventory"
            description="On-hand value at current average costs"
          />
          <Metric label="Active items" value={inventoryItems.length.toLocaleString("en-UG")} />
          <Metric label="At / below reorder level" value={lowStockCount.toLocaleString("en-UG")} />
          <Metric label="Estimated stock value" value={formatUGX(inventoryValue.toDecimalPlaces(2).toString())} />
        </Card>
      </section>

      <Card id="report-top-products">
        <CardHeader
          title="Top products"
          description="Completed sales ranked by recorded sales value"
        />
        {productSales.length === 0 ? (
          <p className="py-4 text-sm text-gray-500">No product sales in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 text-right font-semibold">Quantity</th>
                  <th className="px-4 py-3 text-right font-semibold">Sales value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {productSales.map((product) => (
                  <tr key={product.productName}>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-800">
                      {product.productName}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-600">
                      {(product._sum.quantity ?? new Prisma.Decimal(0)).toString()}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                      {formatUGX((product._sum.lineTotal ?? new Prisma.Decimal(0)).toString())}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card id="report-ledger">
        <CardHeader
          title="Posted ledger activity"
          description="Posted debit and credit totals for the selected period"
          action={
            <Badge tone={recentJournalEntries.length ? "success" : "neutral"}>
              {recentJournalEntries.length} recent entries
            </Badge>
          }
        />
        {journalGroups.length === 0 ? (
          <p className="py-4 text-sm text-gray-500">
            No posted journal entries in this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Account</th>
                  <th className="px-4 py-3 text-right font-semibold">Debits</th>
                  <th className="px-4 py-3 text-right font-semibold">Credits</th>
                  <th className="px-4 py-3 text-right font-semibold">Net balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {journalGroups.map((group) => {
                  const account = accountById.get(group.accountId);
                  if (!account) return null;
                  const debit = group._sum.debit ?? new Prisma.Decimal(0);
                  const credit = group._sum.credit ?? new Prisma.Decimal(0);
                  return (
                    <tr key={group.accountId}>
                      <td className="px-4 py-3 text-sm text-gray-800">
                        <span className="mr-2 font-mono text-gray-500">{account.code}</span>
                        <span className="font-semibold">{account.name}</span>
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-700">
                        {formatUGX(debit.toString())}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-700">
                        {formatUGX(credit.toString())}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                        {formatUGX(debit.minus(credit).toString())}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-gray-200 bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-sm font-bold text-gray-900">Period totals</th>
                  <th className="px-4 py-3 text-right text-sm font-bold">
                    {formatUGX(sumDecimals(journalGroups.map((group) => group._sum.debit)).toString())}
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-bold">
                    {formatUGX(sumDecimals(journalGroups.map((group) => group._sum.credit)).toString())}
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-bold">
                    {formatUGX(
                      sumDecimals(
                        journalGroups.map((group) =>
                          (group._sum.debit ?? new Prisma.Decimal(0)).minus(
                            group._sum.credit ?? new Prisma.Decimal(0)
                          )
                        )
                      ).toString()
                    )}
                  </th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      <section id="report-recent" className="scroll-mt-24 grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent expenses"
            description="Most recent expense transactions in the selected period"
          />
          {recentExpenses.length === 0 ? (
            <p className="py-4 text-sm text-gray-500">No expenses in this period.</p>
          ) : (
            <div className="space-y-3">
              {recentExpenses.map((expense) => (
                <div key={expense.id} className="flex justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-800">
                      {expense.description}
                    </p>
                    <p className="text-xs text-gray-500">
                      {expense.expenseNumber} · {expense.category.name}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-gray-900">
                    {formatUGX(expense.amount.toString())}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <CardHeader
            title="Journal entries"
            description="Latest posted source entries"
          />
          {recentJournalEntries.length === 0 ? (
            <p className="py-4 text-sm text-gray-500">
              Journal entries will appear here after ledger-enabled transactions.
            </p>
          ) : (
            <div className="space-y-3">
              {recentJournalEntries.map((entry) => {
                const debits = sumDecimals(entry.lines.map((line) => line.debit));
                const credits = sumDecimals(entry.lines.map((line) => line.credit));
                return (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        {entry.entryNumber} · {entry.description}
                      </p>
                      <p className="text-xs text-gray-500">
                        {entry.sourceType} · {entry.entryDate.toLocaleDateString("en-UG", { timeZone: "Africa/Kampala" })}
                      </p>
                    </div>
                    <Badge
                      tone={debits.equals(credits) ? "success" : "danger"}
                    >
                      {formatUGX(debits.toString())} Dr / {formatUGX(credits.toString())} Cr
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  detail,
}: {
  title: string;
  value: string;
  detail: string;
}) {
  return (
    <Card>
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <p className="mt-3 text-xl font-bold tracking-tight text-gray-900">
        {value}
      </p>
      <p className="mt-2 text-xs text-gray-400">{detail}</p>
    </Card>
  );
}

function ComparisonRow({
  label,
  current,
  previous,
  currency = true,
}: {
  label: string;
  current: Prisma.Decimal;
  previous: Prisma.Decimal;
  currency?: boolean;
}) {
  const change = current.minus(previous);
  const formatValue = (value: Prisma.Decimal) =>
    currency ? formatUGX(value.toString()) : value.toFixed(0);
  const changeValue = formatValue(change.abs());
  const changeLabel = change.isZero()
    ? changeValue
    : `${change.greaterThan(0) ? "+" : "-"}${changeValue}`;
  const percentChange = previous.isZero()
    ? current.isZero()
      ? "0%"
      : "New"
    : `${change
        .dividedBy(previous.abs())
        .times(100)
        .toDecimalPlaces(1)
        .toString()}%`;

  return (
    <tr>
      <td className="px-4 py-3 text-sm font-medium text-gray-800">{label}</td>
      <td className="px-4 py-3 text-right text-sm text-gray-700">
        {formatValue(current)}
      </td>
      <td className="px-4 py-3 text-right text-sm text-gray-700">
        {formatValue(previous)}
      </td>
      <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
        {changeLabel} <span className="font-normal text-gray-500">({percentChange})</span>
      </td>
    </tr>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-gray-50 p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 text-sm font-bold text-gray-900">{value}</p>
    </div>
  );
}
