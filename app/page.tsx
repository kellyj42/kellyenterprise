"use client";

import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  Factory,
  Truck,
  Receipt,
  Wallet,
  ChartNoAxesCombined,
  Settings,
  Bell,
  Search,
  Menu,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Banknote,
  Clock,
  AlertTriangle,
  Plus,
  MoreHorizontal,
  CalendarDays,
  X,
} from "lucide-react";
import { formatUGX } from "@/lib/currency";
import {
  formatKampalaDate,
  getKampalaDayRangeUtc,
} from "@/lib/timezones";

const dailyStats = {
  revenue: 185000,
  profit: 72000,
  expenses: 28000,
  transactions: 34,
};

const monthlyStats = {
  revenue: 4250000,
  profit: 1480000,
  expenses: 620000,
  transactions: 785,
};

const transactions = [
  { id: "KE-00124", product: "Large Popcorn", time: "10:42 AM", amount: 10000, status: "Completed" },
  { id: "KE-00123", product: "Medium Popcorn", time: "10:35 AM", amount: 1000, status: "Completed" },
  { id: "KE-00122", product: "Small Popcorn", time: "10:21 AM", amount: 500, status: "Completed" },
  { id: "KE-00121", product: "Large Popcorn", time: "09:58 AM", amount: 4000, status: "Completed" },
  { id: "KE-00120", product: "Medium Popcorn", time: "09:40 AM", amount: 3000, status: "Completed" },
];

const weeklySales = [
  { day: "Mon", amount: 45 },
  { day: "Tue", amount: 68 },
  { day: "Wed", amount: 52 },
  { day: "Thu", amount: 85 },
  { day: "Fri", amount: 62 },
  { day: "Sat", amount: 100 },
  { day: "Sun", amount: 75 },
];

const inventory = [
  { name: "Small Popcorn", sku: "POP-SM", stock: 45, unit: "packs", level: "Healthy" },
  { name: "Medium Popcorn", sku: "POP-MD", stock: 8, unit: "packs", level: "Low stock" },
  { name: "Large Popcorn", sku: "POP-LG", stock: 22, unit: "packs", level: "Healthy" },
  { name: "Popcorn Kernels", sku: "RAW-001", stock: 2, unit: "kg", level: "Low stock" },
];

const openingFloatAmount = 20000;
const cashSalesAmount = 185000;
const cashOutAmount = 28000;
const expectedClosingBalance =
  openingFloatAmount + cashSalesAmount - cashOutAmount;
const weeklySalesTotal = 850000;

function Sidebar({
  active,
  onNavigate,
  mobileOpen,
  onClose,
}: {
  active: string;
  onNavigate: (item: string) => void;
  mobileOpen: boolean;
  onClose: () => void;
}) {
  const navigation = [
    {
      heading: "OVERVIEW",
      items: [
        { name: "Dashboard", icon: LayoutDashboard },
      ],
    },
    {
      heading: "BUSINESS OPERATIONS",
      items: [
        { name: "Point of Sale", icon: ShoppingCart },
        { name: "Products", icon: Package },
        { name: "Inventory", icon: Boxes },
        { name: "Production", icon: Factory },
        { name: "Purchases", icon: Truck },
      ],
    },
    {
      heading: "FINANCE",
      items: [
        { name: "Expenses", icon: Receipt },
        { name: "Cash Management", icon: Wallet },
        { name: "Accounting", icon: Banknote },
        { name: "Reports", icon: ChartNoAxesCombined },
      ],
    },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-200 bg-white transition-transform lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-gray-100 px-6">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-gray-900">
              K.E<span className="text-amber-500">.</span>
            </h1>
            <p className="text-xs text-gray-500">Business Management</p>
          </div>

          <button onClick={onClose} className="lg:hidden">
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-7">
          {navigation.map((section) => (
            <div key={section.heading}>
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.15em] text-gray-400">
                {section.heading}
              </p>

              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const selected = active === item.name;

                  return (
                    <button
                      key={item.name}
                      onClick={() => {
                        onNavigate(item.name);
                        onClose();
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                        selected
                          ? "bg-amber-50 text-amber-700"
                          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                      }`}
                    >
                      <Icon size={18} />
                      {item.name}
                      {item.name === "Inventory" && (
                        <span className="ml-auto rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600">
                          2
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-gray-100 p-4">
          <button
            onClick={() => onNavigate("Settings")}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
              active === "Settings"
                ? "bg-amber-50 text-amber-700"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            <Settings size={18} />
            Settings
          </button>

          <div className="mt-4 flex items-center gap-3 rounded-xl bg-gray-50 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700">
              K
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">Business Owner</p>
              <p className="text-xs text-gray-500">Administrator</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

function StatCard({
  title,
  value,
  change,
  positive,
  icon: Icon,
  description,
}: {
  title: string;
  value: string;
  change: string;
  positive: boolean;
  icon: React.ElementType;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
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
        <span
          className={`flex items-center gap-1 text-xs font-semibold ${
            positive ? "text-emerald-600" : "text-red-500"
          }`}
        >
          {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {change}
        </span>
        <span className="text-xs text-gray-400">{description}</span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [period, setPeriod] = useState<"daily" | "monthly">("daily");
  const [active, setActive] = useState("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [formattedToday, setFormattedToday] = useState("Loading date...");

  const stats = period === "daily" ? dailyStats : monthlyStats;

  useEffect(() => {
    const { startUtc } = getKampalaDayRangeUtc();
    setFormattedToday(formatKampalaDate(startUtc));
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-gray-900">
      <Sidebar
        active={active}
        onNavigate={setActive}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <main className="min-h-screen lg:ml-64">
        {/* Header */}
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-gray-200 bg-white/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 hover:bg-gray-100 lg:hidden"
            >
              <Menu size={22} />
            </button>

            <div>
              <p className="text-xs text-gray-400">K.E / Overview</p>
              <h2 className="text-lg font-bold">{active}</h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-500 md:flex">
              <Search size={16} />
              <span>Search...</span>
              <span className="ml-5 rounded bg-gray-100 px-2 py-1 text-xs">⌘ K</span>
            </div>

            <button className="relative rounded-xl border border-gray-200 p-2.5 text-gray-600 hover:bg-gray-50">
              <Bell size={19} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
            </button>

            <div className="hidden h-10 w-10 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700 sm:flex">
              K
            </div>
          </div>
        </header>

        <div className="space-y-7 p-4 md:p-8">
          {/* Welcome section */}
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm text-gray-500">{formattedToday}</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
                Welcome back! 👋
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Here&apos;s what is happening with your business today.
              </p>
            </div>

            <button
              onClick={() => setActive("Point of Sale")}
              className="flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600"
            >
              <Plus size={18} />
              New Sale
            </button>
          </section>

          {/* Period selector */}
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-gray-900">Business Overview</h3>
              <p className="mt-1 text-xs text-gray-500">
                Monitor your business performance.
              </p>
            </div>

            <div className="flex rounded-xl border border-gray-200 bg-white p-1">
              <button
                onClick={() => setPeriod("daily")}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  period === "daily"
                    ? "bg-amber-500 text-white"
                    : "text-gray-500 hover:bg-gray-50"
                }`}
              >
                Today
              </button>
              <button
                onClick={() => setPeriod("monthly")}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  period === "monthly"
                    ? "bg-amber-500 text-white"
                    : "text-gray-500 hover:bg-gray-50"
                }`}
              >
                This Month
              </button>
            </div>
          </section>

          {/* Statistics */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Revenue"
              value={formatUGX(stats.revenue)}
              change="+12.5%"
              positive={true}
              icon={Banknote}
              description="vs previous period"
            />
            <StatCard
              title="Net Profit"
              value={formatUGX(stats.profit)}
              change="+8.2%"
              positive={true}
              icon={TrendingUp}
              description="vs previous period"
            />
            <StatCard
              title="Total Expenses"
              value={formatUGX(stats.expenses)}
              change="+2.4%"
              positive={false}
              icon={Receipt}
              description="vs previous period"
            />
            <StatCard
              title="Transactions"
              value={stats.transactions.toLocaleString("en-UG")}
              change="+15.3%"
              positive={true}
              icon={ShoppingCart}
              description="vs previous period"
            />
          </section>

          {/* Cash and profit section */}
          <section className="grid gap-5 xl:grid-cols-3">
            {/* Cash float */}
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

                <button
                  onClick={() => setActive("Cash Management")}
                  className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-gray-900 transition hover:bg-gray-100"
                >
                  View Cash Session
                </button>
              </div>
            </div>

            {/* Cash session status */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">Cash Session</h3>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Open
                </span>
              </div>

              <div className="mt-7 flex items-center gap-3">
                <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
                  <Clock size={22} />
                </div>
                <div>
                  <p className="text-sm font-semibold">Started at 8:00 AM</p>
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

              <button
                onClick={() => setActive("Cash Management")}
                className="mt-7 w-full rounded-xl border border-gray-200 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Manage Cash
              </button>
            </div>
          </section>

          {/* Chart and inventory */}
          <section className="grid gap-5 xl:grid-cols-3">
            {/* Sales chart */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold">Sales Overview</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Sales performance over the last 7 days
                  </p>
                </div>
                <button className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600">
                  <CalendarDays size={15} />
                  This Week
                  <ChevronDown size={14} />
                </button>
              </div>

              <div className="mt-8 flex h-56 items-end justify-between gap-3 border-b border-gray-100 pb-2">
                {weeklySales.map((item) => (
                  <div
                    key={item.day}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-3"
                  >
                    <div className="flex h-full w-full items-end justify-center">
                      <div
                        className={`w-full max-w-12 rounded-t-lg transition hover:opacity-80 ${
                          item.day === "Sat" ? "bg-amber-500" : "bg-amber-200"
                        }`}
                        style={{ height: `${item.amount}%` }}
                        title={`${item.amount}% of weekly peak`}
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
                <div className="flex items-center gap-1 text-xs font-semibold text-emerald-600">
                  <TrendingUp size={15} />
                  12.5% growth
                </div>
              </div>
            </div>

            {/* Inventory alerts */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold">Inventory Status</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Current stock levels
                  </p>
                </div>
                <button
                  onClick={() => setActive("Inventory")}
                  className="text-xs font-semibold text-amber-600 hover:text-amber-700"
                >
                  View all
                </button>
              </div>

              <div className="mt-5 space-y-5">
                {inventory.map((item) => (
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
                        <p
                          className={`text-[10px] font-semibold ${
                            item.level === "Low stock"
                              ? "text-red-500"
                              : "text-emerald-600"
                          }`}
                        >
                          {item.level}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-red-700">
                <AlertTriangle size={17} className="mt-0.5 shrink-0" />
                <p className="text-xs leading-5">
                  2 inventory items need attention. Consider restocking soon.
                </p>
              </div>
            </div>
          </section>

          {/* Transactions */}
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-6">
              <div>
                <h3 className="font-bold">Recent Transactions</h3>
                <p className="mt-1 text-xs text-gray-500">
                  Latest sales recorded in your business
                </p>
              </div>

              <button
                onClick={() => setActive("Reports")}
                className="text-sm font-semibold text-amber-600 hover:text-amber-700"
              >
                View all transactions
              </button>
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
                  {transactions.map((transaction) => (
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
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                          {transaction.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4">
              <p className="text-xs text-gray-400">
                Showing 5 recent transactions
              </p>
              <button className="flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-amber-600">
                More
                <MoreHorizontal size={16} />
              </button>
            </div>
          </section>

          {/* Bottom note */}
          <footer className="flex flex-col justify-between gap-2 pb-4 text-xs text-gray-400 sm:flex-row">
            <p>© 2026 K.E Popcorn Management System</p>
            <p>All amounts displayed in Uganda Shillings (UGX)</p>
          </footer>
        </div>
      </main>
    </div>
  );
}