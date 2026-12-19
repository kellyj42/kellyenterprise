"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { Bell, LogOut, Menu, X } from "lucide-react";
import { formatUGX } from "@/lib/currency";
import { MonitorWidget } from "@/components/monitor/monitor-widget";
import { NAV_ITEMS } from "./nav-items";

type Theme = "light" | "dark";

const ThemeContext = createContext<{
  theme: Theme;
  setTheme: (theme: Theme) => void;
} | null>(null);

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useAppTheme must be used within the app shell");
  }
  return context;
}

interface AppNotifications {
  fingerprint: string;
  lowStock: {
    count: number;
    items: Array<{
      id: string;
      name: string;
      currentStock: string;
      unit: string;
    }>;
  };
  unpaidPurchases: {
    count: number;
    outstandingAmount: number;
    purchases: Array<{
      id: string;
      purchaseNumber: string;
      supplierName: string;
      amountOwed: string;
    }>;
  };
}

interface AppShellProps {
  ownerName: string;
  ownerEmail: string;
  ownerRole: string;
  monitorEnabled: boolean;
  notifications: AppNotifications;
  clearedNotificationFingerprint: string | null;
  initialTheme: Theme;
  children: React.ReactNode;
}

export function AppShell({
  ownerName,
  ownerEmail,
  ownerRole,
  monitorEnabled,
  notifications,
  clearedNotificationFingerprint,
  initialTheme,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [clearedFingerprint, setClearedFingerprint] = useState(
    clearedNotificationFingerprint
  );
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const activeNotificationCount =
    notifications.lowStock.count + notifications.unpaidPurchases.count;
  const notificationsCleared =
    clearedFingerprint === notifications.fingerprint;
  const notificationCount = notificationsCleared ? 0 : activeNotificationCount;

  function setTheme(nextTheme: Theme) {
    setThemeState(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `theme-preference=${nextTheme}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <div
        data-theme={theme}
        className="flex min-h-screen bg-[#F8F9FB] text-gray-900"
      >
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-gray-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-gray-100 px-6">
          <Link href="/dashboard" className="text-xl font-extrabold tracking-tight">
            K.E<span className="text-amber-500">.</span>
            <span className="ml-2 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
              UGX
            </span>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.filter(
            (item) =>
              item.available &&
              (!item.ownerOnly || ownerRole === "OWNER") &&
              ((item.href !== "/users" && item.href !== "/settings") ||
                ownerRole === "OWNER")
          ).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  setMobileOpen(false);
                  setNotificationsOpen(false);
                }}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-amber-500 text-white shadow-2xs"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-gray-100 p-4">
          <div className="mb-3 px-2">
            <p className="truncate text-xs font-bold text-gray-900">{ownerName}</p>
            <p className="truncate text-[11px] text-gray-500">{ownerEmail}</p>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center border-b border-gray-200 bg-white/90 px-4 backdrop-blur-xs lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-medium text-gray-500">
              Africa/Kampala (EAT) &bull; Currency: <strong className="text-gray-800">UGX</strong>
            </span>
          </div>
          <div className="relative ml-auto">
            <button
              type="button"
              aria-label={`Notifications${notificationCount ? `, ${notificationCount} active alerts` : ", none"}`}
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen((open) => !open)}
              className="relative rounded-xl p-2 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
            >
              <Bell className="h-5 w-5" />
              {notificationCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
                >
                  {notificationCount > 99 ? "99+" : notificationCount}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <div
                aria-label="Notifications"
                className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl"
              >
                <div className="border-b border-gray-100 px-4 py-3">
                  <h2 className="text-sm font-bold text-gray-900">
                    Notifications
                  </h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {notificationCount > 0
                      ? `${notificationCount} item${notificationCount === 1 ? "" : "s"} need attention`
                      : "You're all caught up."}
                  </p>
                </div>
                {notificationCount === 0 ? (
                  <p className="px-4 py-5 text-sm text-gray-500">
                    {notificationsCleared
                      ? "Notifications cleared. New or updated alerts will appear here."
                      : "No current alerts."}
                  </p>
                ) : (
                  <div className="max-h-[min(70vh,28rem)] overflow-y-auto divide-y divide-gray-100">
                    {notifications.lowStock.count > 0 && (
                      <Link
                        href="/inventory"
                        onClick={() => setNotificationsOpen(false)}
                        className="block px-4 py-3 transition hover:bg-gray-50"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-gray-900">
                            Low or out of stock
                          </p>
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                            {notifications.lowStock.count}
                          </span>
                        </div>
                        <ul className="mt-2 space-y-1">
                          {notifications.lowStock.items.map((item) => (
                            <li
                              key={item.id}
                              className="truncate text-xs text-gray-600"
                            >
                              {item.name}: {item.currentStock} {item.unit}
                            </li>
                          ))}
                          {notifications.lowStock.count >
                            notifications.lowStock.items.length && (
                            <li className="text-xs text-gray-500">
                              +{" "}
                              {notifications.lowStock.count -
                                notifications.lowStock.items.length}{" "}
                              more items
                            </li>
                          )}
                        </ul>
                        <p className="mt-2 text-xs font-semibold text-amber-700">
                          View inventory
                        </p>
                      </Link>
                    )}
                    {notifications.unpaidPurchases.count > 0 && (
                      <Link
                        href="/purchases"
                        onClick={() => setNotificationsOpen(false)}
                        className="block px-4 py-3 transition hover:bg-gray-50"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-gray-900">
                            Supplier payments outstanding
                          </p>
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                            {notifications.unpaidPurchases.count}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-gray-600">
                          {formatUGX(
                            notifications.unpaidPurchases.outstandingAmount
                          )}{" "}
                          owed across unpaid purchases
                        </p>
                        <ul className="mt-2 space-y-1">
                          {notifications.unpaidPurchases.purchases.map(
                            (purchase) => (
                              <li
                                key={purchase.id}
                                className="truncate text-xs text-gray-600"
                              >
                                {purchase.purchaseNumber} ·{" "}
                                {purchase.supplierName} ·{" "}
                                {formatUGX(purchase.amountOwed)}
                              </li>
                            )
                          )}
                          {notifications.unpaidPurchases.count >
                            notifications.unpaidPurchases.purchases.length && (
                            <li className="text-xs text-gray-500">
                              +{" "}
                              {notifications.unpaidPurchases.count -
                                notifications.unpaidPurchases.purchases.length}{" "}
                              more purchases
                            </li>
                          )}
                        </ul>
                        <p className="mt-2 text-xs font-semibold text-amber-700">
                          View purchases
                        </p>
                      </Link>
                    )}
                  </div>
                )}
                {notificationCount > 0 && (
                  <div className="border-t border-gray-100 px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        const secure =
                          window.location.protocol === "https:" ? "; secure" : "";
                        document.cookie = `cleared-notifications=${notifications.fingerprint}; path=/; max-age=2592000; samesite=lax${secure}`;
                        setClearedFingerprint(notifications.fingerprint);
                      }}
                      className="text-xs font-semibold text-gray-600 hover:text-gray-900"
                    >
                      Clear notifications
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-8">
          {children}
        </main>
      </div>
        {monitorEnabled && <MonitorWidget />}
      </div>
    </ThemeContext.Provider>
  );
}
