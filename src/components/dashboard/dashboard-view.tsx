import {
  ShoppingCart,
  Receipt,
  TrendingUp,
  Banknote,
  Clock,
  Wallet,
  AlertTriangle,
} from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatUGX } from "@/lib/currency";

const dailyStats = {
  revenue: 0,
  profit: 0,
  expenses: 0,
  transactions: 0,
};

const recentTransactions: Array<{
  id: string;
  product: string;
  time: string;
  amount: number;
  status: string;
}> = [];

const weeklySales = [
  { day: "Mon", amount: 0 },
  { day: "Tue", amount: 0 },
  { day: "Wed", amount: 0 },
  { day: "Thu", amount: 0 },
  { day: "Fri", amount: 0 },
  { day: "Sat", amount: 0 },
  { day: "Sun", amount: 0 },
];

const inventorySummary = [
  { name: "Small Popcorn", sku: "POP-SM", stock: 0, unit: "packs", level: "No stock" },
  { name: "Medium Popcorn", sku: "POP-MD", stock: 0, unit: "packs", level: "No stock" },
  { name: "Large Popcorn", sku: "POP-LG", stock: 0, unit: "packs", level: "No stock" },
];

const openingFloatAmount = 0;
const cashSalesAmount = 0;
const cashOutAmount = 0;
const expectedClosingBalance =
  openingFloatAmount + cashSalesAmount - cashOutAmount;
const weeklySalesTotal = 0;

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
          <h3 className="mt-3 text-2xl font-bold tracking-tight text-gray-900">
            {value}
          </h3>
        </div>

        <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
          <Icon size={21} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-gray-400">{description}</span>
      </div>
    </Card>
  );
}

export function DashboardView({ formattedToday }: { formattedToday: string }) {
  return (
    <div className="space-y-7">
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm text-gray-500">{formattedToday}</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
                Welcome back!
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Here&apos;s what is happening with K.E today.
              </p>
            </div>

          </section>

          <section className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-gray-900">Business Overview</h3>
              <p className="mt-1 text-xs text-gray-500">
                Monitor your business performance in UGX.
              </p>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Revenue"
              value={formatUGX(dailyStats.revenue)}
              icon={Banknote}
              description="No data yet"
            />
            <StatCard
              title="Net Profit"
              value={formatUGX(dailyStats.profit)}
              icon={TrendingUp}
              description="No data yet"
            />
            <StatCard
              title="Total Expenses"
              value={formatUGX(dailyStats.expenses)}
              icon={Receipt}
              description="No data yet"
            />
            <StatCard
              title="Transactions"
              value={dailyStats.transactions.toLocaleString("en-UG")}
              icon={ShoppingCart}
              description="No data yet"
            />
          </section>

          <section className="grid gap-5 xl:grid-cols-3">
            <div className="rounded-2xl bg-[#172B3A] p-6 text-white shadow-sm xl:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-300">
                    Daily Cash Management
                  </p>
                  <h3 className="mt-1 text-xl font-bold">Cash Position</h3>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <Wallet size={22} />
                </div>
              </div>

              <div className="mt-7 grid gap-6 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-gray-400">Opening Float</p>
                  <p className="mt-2 text-xl font-bold">
                    {formatUGX(openingFloatAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Cash Sales</p>
                  <p className="mt-2 text-xl font-bold text-emerald-400">
                    +{formatUGX(cashSalesAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Cash Out</p>
                  <p className="mt-2 text-xl font-bold text-red-300">
                    -{formatUGX(cashOutAmount)}
                  </p>
                </div>
              </div>

              <div className="my-6 border-t border-white/10" />

              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-sm text-gray-300">Expected Closing Balance</p>
                  <h2 className="mt-1 text-3xl font-bold tracking-tight">
                    {formatUGX(expectedClosingBalance)}
                  </h2>
                  <p className="mt-2 text-xs text-gray-400">
                    Opening float + cash sales - cash out
                  </p>
                </div>

              </div>
            </div>

            <Card className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">Cash Session</h3>
                  <Badge tone="neutral">No Active Session</Badge>
                </div>

                <div className="mt-7 flex items-center gap-3">
                  <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
                    <Clock size={22} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Session not started</p>
                    <p className="text-xs text-gray-400">{formattedToday}</p>
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Actual closing cash</span>
                    <span className="font-semibold">Not recorded</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Cash difference</span>
                    <span className="font-semibold text-gray-400">Pending</span>
                  </div>
                </div>
              </div>

            </Card>
          </section>

          <section className="grid gap-5 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader
                title="Sales Overview"
                description="Sales performance over the last 7 days"
              />

              <div className="mt-6 flex h-56 items-end justify-between gap-3 border-b border-gray-100 pb-2">
                {weeklySales.map((item) => (
                  <div
                    key={item.day}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-3"
                  >
                    <div className="flex h-full w-full items-end justify-center">
                      <div
                        className="w-full max-w-12 rounded-t-lg bg-amber-200 transition hover:opacity-80"
                        style={{ height: `${Math.max(item.amount, 4)}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-400">{item.day}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-400">Weekly sales total</p>
                  <p className="mt-1 text-xl font-bold">
                    {formatUGX(weeklySalesTotal)}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-gray-500">
                  <TrendingUp size={15} />
                  Awaiting sales data
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Inventory Status"
                description="Starting catalog items"
              />

              <div className="mt-2 space-y-5">
                {inventorySummary.map((item) => (
                  <div key={item.sku}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{item.name}</p>
                        <p className="text-xs text-gray-400">{item.sku}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">
                          {item.stock} {item.unit}
                        </p>
                        <Badge tone="neutral">{item.level}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-amber-800">
                <AlertTriangle size={17} className="mt-0.5 shrink-0" />
                <p className="text-xs leading-5">
                  Stock counts start at 0 until inventory or production batches are recorded.
                </p>
              </div>
            </Card>
          </section>

          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-6">
              <div>
                <h3 className="font-bold">Recent Transactions</h3>
                <p className="mt-1 text-xs text-gray-500">
                  Latest sales recorded in your business
                </p>
              </div>

            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left">
                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-400">
                  <tr>
                    <th className="px-6 py-4 font-semibold">Transaction ID</th>
                    <th className="px-6 py-4 font-semibold">Product</th>
                    <th className="px-6 py-4 font-semibold">Time</th>
                    <th className="px-6 py-4 font-semibold">Payment</th>
                    <th className="px-6 py-4 font-semibold">Amount</th>
                    <th className="px-6 py-4 font-semibold">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {recentTransactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-6 py-8 text-center text-sm text-gray-400"
                      >
                        Transactions will appear here after your first sale.
                      </td>
                    </tr>
                  ) : (
                    recentTransactions.map((transaction) => (
                      <tr key={transaction.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm font-semibold text-gray-700">
                          {transaction.id}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {transaction.product}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {transaction.time}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          Cash
                        </td>
                        <td className="px-6 py-4 text-sm font-semibold">
                          {formatUGX(transaction.amount)}
                        </td>
                        <td className="px-6 py-4">
                          <Badge tone="success">{transaction.status}</Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4">
              <p className="text-xs text-gray-400">
                Showing {recentTransactions.length} recent transactions
              </p>
            </div>
          </Card>

          <footer className="flex flex-col justify-between gap-2 pb-4 text-xs text-gray-400 sm:flex-row">
            <p>© 2026 K.E Business Management System</p>
            <p>All amounts displayed in Uganda Shillings (UGX)</p>
          </footer>
    </div>
  );
}