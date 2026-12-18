import { Suspense } from "react";
import { connection } from "next/server";
import { Prisma } from "../../../generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { SectionJump } from "@/components/ui/section-jump";
import { formatUGX } from "@/lib/currency";
import { prisma } from "@/lib/prisma";
import {
  formatKampalaDate,
  formatKampalaDateTime,
  getKampalaDayRangeUtc,
} from "@/lib/timezones";

export const instant = false;

type SearchParams = Promise<{
  from?: string | string[];
  to?: string | string[];
  accountId?: string | string[];
}>;

function getDateParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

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

export default function AccountingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Loading accounting records...</p>}>
      <AccountingData searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountingData({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const today = currentBusinessDate();
  const requestedFrom = getDateParam(params.from);
  const requestedTo = getDateParam(params.to);
  const validFrom = requestedFrom === undefined || isIsoDate(requestedFrom);
  const validTo = requestedTo === undefined || isIsoDate(requestedTo);
  const from = validFrom ? requestedFrom ?? today : today;
  const to = validTo ? requestedTo ?? today : today;
  const validOrder = from <= to;
  const periodError =
    !validFrom || !validTo
      ? "Enter dates in YYYY-MM-DD format."
      : !validOrder
        ? "The start date must be on or before the end date."
        : null;
  const startDate = validOrder ? from : today;
  const endDate = validOrder ? to : today;
  const range = {
    gte: getKampalaDayRangeUtc(startDate).startUtc,
    lte: getKampalaDayRangeUtc(endDate).endUtc,
  };
  const requestedAccountId = getDateParam(params.accountId);

  const [accounts, entries, groupedLines] = await Promise.all([
    prisma.account.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
    }),
    prisma.journalEntry.findMany({
      where: { entryDate: range },
      orderBy: [{ entryDate: "desc" }, { entryNumber: "desc" }],
      take: 30,
      select: {
        id: true,
        entryNumber: true,
        entryDate: true,
        description: true,
        sourceType: true,
        status: true,
        lines: {
          orderBy: { account: { code: "asc" } },
          select: {
            debit: true,
            credit: true,
            memo: true,
            account: { select: { code: true, name: true } },
          },
        },
      },
    }),
    prisma.journalLine.groupBy({
      by: ["accountId"],
      where: {
        journalEntry: {
          is: { status: { in: ["POSTED", "REVERSED"] }, entryDate: { lte: getKampalaDayRangeUtc(endDate).endUtc } },
        },
      },
      _sum: { debit: true, credit: true },
    }),
  ]);
  const selectedAccountId = accounts.some((account) => account.id === requestedAccountId)
    ? requestedAccountId!
    : accounts[0]?.id;
  const generalLedger = selectedAccountId ? await prisma.journalLine.findMany({
    where: { accountId: selectedAccountId, journalEntry: { is: { status: { in: ["POSTED", "REVERSED"] }, entryDate: range } } },
    orderBy: [{ journalEntry: { entryDate: "asc" } }, { createdAt: "asc" }],
    select: { debit: true, credit: true, memo: true, journalEntry: { select: { entryNumber: true, entryDate: true, description: true } } },
  }) : [];

  const totalsByAccount = new Map(
    groupedLines.map((group) => [
      group.accountId,
      {
        debit: group._sum.debit ?? new Prisma.Decimal(0),
        credit: group._sum.credit ?? new Prisma.Decimal(0),
      },
    ])
  );
  const trialRows = accounts.map((account) => {
    const totals = totalsByAccount.get(account.id) ?? {
      debit: new Prisma.Decimal(0),
      credit: new Prisma.Decimal(0),
    };
    return { account, ...totals };
  });
  const totalDebits = trialRows.reduce(
    (total, row) => total.plus(row.debit),
    new Prisma.Decimal(0)
  );
  const totalCredits = trialRows.reduce(
    (total, row) => total.plus(row.credit),
    new Prisma.Decimal(0)
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Accounting</h1>
        <p className="mt-1 text-sm text-gray-500">
          Review the chart of accounts, trial balance, and posting history.
        </p>
      </header>

      <SectionJump sections={[
        { id: "accounting-period", label: "Date range" },
        { id: "accounting-trial-balance", label: "Trial Balance" },
        { id: "accounting-general-ledger", label: "General Ledger" },
        { id: "accounting-journal-entries", label: "Journal entries" },
        { id: "accounting-chart", label: "Chart of Accounts" },
      ]} />

      <Card id="accounting-period">
        <form method="get" className="grid gap-3 sm:grid-cols-[160px_160px_auto] sm:items-end">
          <label className="grid gap-1 text-xs font-semibold text-gray-600">
            From
            <input
              type="date"
              name="from"
              defaultValue={startDate}
              className="h-10 rounded-xl border border-gray-200 px-3 text-sm"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-gray-600">
            To
            <input
              type="date"
              name="to"
              defaultValue={endDate}
              className="h-10 rounded-xl border border-gray-200 px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            className="h-10 rounded-xl bg-gray-950 px-4 text-sm font-semibold text-white"
          >
            Apply period
          </button>
        </form>
        {periodError && (
          <p className="mt-3 text-sm font-medium text-red-600" role="alert">
            {periodError}
          </p>
        )}
      </Card>

      <Card id="accounting-trial-balance">
        <CardHeader
          title="Trial Balance"
          description={`${formatKampalaDate(new Date(`${startDate}T00:00:00+03:00`))} to ${formatKampalaDate(new Date(`${endDate}T00:00:00+03:00`))}`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-gray-500">
              <tr>
                <th className="py-2">Account</th>
                <th className="py-2 text-right">Debits</th>
                <th className="py-2 text-right">Credits</th>
              </tr>
            </thead>
            <tbody>
              {trialRows.map((row) => (
                <tr key={row.account.id} className="border-b border-gray-100 last:border-0">
                  <td className="py-3">
                    <span className="font-mono text-xs text-gray-500">{row.account.code}</span>
                    <span className="ml-2 font-medium text-gray-900">{row.account.name}</span>
                  </td>
                  <td className="py-3 text-right tabular-nums">{formatUGX(row.debit.toString())}</td>
                  <td className="py-3 text-right tabular-nums">{formatUGX(row.credit.toString())}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-bold">
                <td className="py-3">Totals</td>
                <td className="py-3 text-right">{formatUGX(totalDebits.toString())}</td>
                <td className="py-3 text-right">{formatUGX(totalCredits.toString())}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        {totalDebits.equals(totalCredits) ? (
          <Badge tone="success">Balanced</Badge>
        ) : (
          <Badge tone="danger">Out of balance</Badge>
        )}
      </Card>

      <Card id="accounting-general-ledger">
        <CardHeader title="General Ledger" description={`Account activity from ${startDate} through ${endDate}`} />
        <form method="get" className="mb-4 flex flex-wrap gap-2">
          <input type="hidden" name="from" value={startDate} /><input type="hidden" name="to" value={endDate} />
          <select name="accountId" defaultValue={selectedAccountId} className="rounded-lg border px-3 py-2 text-sm">{accounts.map((account) => <option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select>
          <button className="rounded-lg bg-gray-900 px-4 py-2 text-sm text-white">Show account</button>
        </form>
        {!generalLedger.length ? <p className="text-sm text-gray-500">No activity for this account in the selected period.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="border-b text-xs uppercase text-gray-500"><tr><th className="py-2">Date / Entry</th><th className="py-2">Description</th><th className="py-2 text-right">Debit</th><th className="py-2 text-right">Credit</th></tr></thead><tbody>{generalLedger.map((line, index) => <tr key={`${line.journalEntry.entryNumber}-${index}`} className="border-b"><td className="py-2">{formatKampalaDate(line.journalEntry.entryDate)} · {line.journalEntry.entryNumber}</td><td className="py-2">{line.memo ?? line.journalEntry.description}</td><td className="py-2 text-right">{formatUGX(line.debit.toString())}</td><td className="py-2 text-right">{formatUGX(line.credit.toString())}</td></tr>)}</tbody></table></div>}
      </Card>

      <Card id="accounting-journal-entries">
        <CardHeader title="Recent Journal Entries" description="Posted and reversed ledger entries" />
        {entries.length === 0 ? (
          <p className="text-sm text-gray-500">No journal entries in this period.</p>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <details key={entry.id} className="rounded-xl border border-gray-200 px-4 py-3">
                <summary className="cursor-pointer list-none">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs text-gray-500">{entry.entryNumber}</span>
                      <span className="ml-2 font-semibold text-gray-900">{entry.description}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={entry.status === "POSTED" ? "success" : "neutral"}>
                        {entry.status}
                      </Badge>
                      <span className="text-xs text-gray-500">
                        {formatKampalaDateTime(entry.entryDate)}
                      </span>
                    </div>
                  </div>
                </summary>
                <div className="mt-3 border-t pt-3">
                  {entry.lines.map((line, index) => (
                    <div
                      key={`${entry.id}-${index}`}
                      className="grid grid-cols-[1fr_auto_auto] gap-3 py-1 text-sm"
                    >
                      <span>
                        <span className="font-mono text-xs text-gray-500">{line.account.code}</span>
                        <span className="ml-2 text-gray-700">{line.account.name}</span>
                      </span>
                      <span className="tabular-nums">Dr {formatUGX(line.debit.toString())}</span>
                      <span className="tabular-nums">Cr {formatUGX(line.credit.toString())}</span>
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
        )}
      </Card>

      <Card id="accounting-chart">
        <CardHeader title="Chart of Accounts" description="Active general-ledger accounts" />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((account) => (
            <div key={account.id} className="rounded-xl bg-gray-50 px-4 py-3">
              <span className="font-mono text-xs text-gray-500">{account.code}</span>
              <p className="font-semibold text-gray-900">{account.name}</p>
              <p className="mt-1 text-xs text-gray-500">{account.type.replace("_", " ")}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
