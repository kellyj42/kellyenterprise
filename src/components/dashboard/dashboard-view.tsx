import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  Clock,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { formatUGX } from "@/lib/currency";

interface DashboardViewProps {
  formattedToday: string;
  stats: {
    revenue: string;
    profit: string;
    expenses: string;
    transactions: number;
  };
  cashSession: {
    openedAt: string;
    openingBalance: string;
    expectedClosingCash: string;
  } | null;
  cashToday: { salesIn: string; cashOut: string };
  weeklySales: Array<{ day: string; amount: number; total: string }>;
  weeklySalesTotal: string;
  inventory: Array<{
    id: string;
    name: string;
    sku: string;
    stock: string;
    unit: string;
    reorderLevel: string;
  }>;
  recentTransactions: Array<{
    id: string;
    reference: string;
    description: string;
    time: string;
    type: "Sale" | "Purchase" | "Expense" | "Production";
    amount: string;
  }>;
}

function StatCard({
  title,
  value,
  icon: Icon,
  description,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  description: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-gray-900">
            {value}
          </h2>
        </div>
        <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
          <Icon size={21} />
        </div>
      </div>
      <p className="mt-4 text-xs text-gray-400">{description}</p>
    </Card>
  );
}

export function DashboardView({
  formattedToday,
  stats,
  cashSession,
  cashToday,
  weeklySales,
  weeklySalesTotal,
  inventory,
  recentTransactions,
}: DashboardViewProps) {
  return (
    <div className="space-y-7">
      <section>
        <p className="text-sm text-gray-500">{formattedToday}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
          Business dashboard
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Today&apos;s sales, cash, expenses, and stock from your records.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Sales today"
          value={formatUGX(stats.revenue)}
          icon={Banknote}
          description="Completed sales recorded today"
        />
        <StatCard
          title="Ledger net profit"
          value={formatUGX(stats.profit)}
          icon={TrendingUp}
          description="Posted revenue less COGS and expenses today"
        />
        <StatCard
          title="Expenses today"
          value={formatUGX(stats.expenses)}
          icon={Receipt}
          description="Recorded operating expenses"
        />
        <StatCard
          title="Transactions today"
          value={stats.transactions.toLocaleString("en-UG")}
          icon={ShoppingCart}
          description="Completed sales, purchases, and expenses"
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-3">
        <Card className="bg-[#172B3A] text-white xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-300">Cash management</p>
              <h2 className="mt-1 text-xl font-bold">Active shift</h2>
            </div>
            <Wallet size={22} />
          </div>
          {cashSession ? (
            <>
              <div className="mt-7 grid gap-6 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-gray-400">Opening float</p>
                  <p className="mt-2 text-lg font-bold">
                    {formatUGX(cashSession.openingBalance)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Cash sales today</p>
                  <p className="mt-2 text-lg font-bold text-emerald-400">
                    +{formatUGX(cashToday.salesIn)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Cash out today</p>
                  <p className="mt-2 text-lg font-bold text-red-300">
                    {formatUGX(cashToday.cashOut)}
                  </p>
                </div>
              </div>
              <div className="my-6 border-t border-white/10" />
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-300">Expected cash balance</p>
                  <p className="mt-1 text-3xl font-bold">
                    {formatUGX(cashSession.expectedClosingCash)}
                  </p>
                </div>
                <p className="text-xs text-gray-400">
                  Opened {cashSession.openedAt}
                </p>
              </div>
            </>
          ) : (
            <div className="mt-6 rounded-xl bg-white/10 p-4">
              <p className="font-semibold">No active cash session</p>
              <p className="mt-1 text-sm text-gray-300">
                Open a shift before recording sales or cash expenses.
              </p>
              <Link
                href="/cash"
                className="mt-3 inline-block text-sm font-semibold text-amber-300 underline"
              >
                Go to Cash &amp; Shifts
              </Link>
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-gray-900">Cash session</h2>
            <Badge tone={cashSession ? "success" : "neutral"}>
              {cashSession ? "Open" : "Closed"}
            </Badge>
          </div>
          <div className="mt-7 flex items-center gap-3">
            <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
              <Clock size={22} />
            </div>
            <div>
              <p className="text-sm font-semibold">
                {cashSession ? "Shift in progress" : "No shift in progress"}
              </p>
              <p className="text-xs text-gray-400">
                {cashSession?.openedAt ?? formattedToday}
              </p>
            </div>
          </div>
          <Link
            href="/cash"
            className="mt-6 inline-block text-sm font-semibold text-amber-700 hover:underline"
          >
            View cash sessions
          </Link>
        </Card>
      </section>

      <section className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Sales overview"
            description="Completed sales for the last seven business days"
          />
          <div className="mt-6 flex h-52 items-end justify-between gap-3 border-b border-gray-100 pb-2">
            {weeklySales.map((item) => (
              <div
                key={item.day}
                className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                title={`${item.day}: ${formatUGX(item.total)}`}
              >
                <span className="text-[10px] text-gray-500">
                  {Number(item.total) > 0 ? formatUGX(item.total) : ""}
                </span>
                <div className="flex h-full w-full items-end justify-center">
                  <div
                    className="w-full max-w-12 rounded-t-lg bg-amber-400 transition hover:bg-amber-500"
                    style={{ height: `${item.amount}%` }}
                  />
                </div>
                <span className="text-xs text-gray-400">{item.day}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-400">Seven-day sales total</p>
              <p className="mt-1 text-xl font-bold text-gray-900">
                {formatUGX(weeklySalesTotal)}
              </p>
            </div>
            <Link
              href="/reports"
              className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
            >
              <TrendingUp size={15} /> View reports
            </Link>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Inventory status"
            description="Items with the lowest current stock"
          />
          {inventory.length === 0 ? (
            <p className="py-5 text-sm text-gray-500">No inventory items yet.</p>
          ) : (
            <div className="mt-2 space-y-4">
              {inventory.map((item) => {
                const stock = Number(item.stock);
                const reorderLevel = Number(item.reorderLevel);
                const outOfStock = stock <= 0;
                const lowStock = !outOfStock && stock <= reorderLevel;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900">
                        {item.name}
                      </p>
                      <p className="text-xs text-gray-400">{item.sku}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold">
                        {item.stock} {item.unit}
                      </p>
                      <Badge
                        tone={
                          outOfStock ? "danger" : lowStock ? "warning" : "success"
                        }
                      >
                        {outOfStock ? "Out of stock" : lowStock ? "Low stock" : "In stock"}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <Link
            href="/inventory"
            className="mt-5 inline-block text-sm font-semibold text-amber-700 hover:underline"
          >
            Manage inventory
          </Link>
          {inventory.some((item) => Number(item.stock) <= 0) && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              Items with no stock cannot be sold or used in production.
            </p>
          )}
        </Card>
      </section>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-6">
          <div>
            <h2 className="font-bold">Recent activity</h2>
            <p className="mt-1 text-xs text-gray-500">
              Latest sales, purchases, production, and expenses
            </p>
          </div>
          <Link
            href="/reports"
            className="text-sm font-semibold text-amber-700 hover:underline"
          >
            All reports
          </Link>
        </div>
        {recentTransactions.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-gray-400">
            Transactions will appear here as you use the system.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-400">
                <tr>
                  <th className="px-6 py-4 font-semibold">Reference</th>
                  <th className="px-6 py-4 font-semibold">Activity</th>
                  <th className="px-6 py-4 font-semibold">Time</th>
                  <th className="px-6 py-4 font-semibold">Type</th>
                  <th className="px-6 py-4 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentTransactions.map((transaction) => (
                  <tr key={`${transaction.type}-${transaction.id}`}>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-700">
                      {transaction.reference}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {transaction.description}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {transaction.time}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {transaction.type}
                    </td>
                    <td className="px-6 py-4 text-right text-sm font-semibold">
                      {formatUGX(transaction.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <footer className="flex flex-col justify-between gap-2 pb-4 text-xs text-gray-400 sm:flex-row">
        <p>K.E Business Management System</p>
        <p>All amounts displayed in Uganda Shillings (UGX)</p>
      </footer>
    </div>
  );
}
