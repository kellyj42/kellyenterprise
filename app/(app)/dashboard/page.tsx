import { Suspense } from "react";
import { connection } from "next/server";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { formatKampalaDate, getKampalaDayRangeUtc } from "@/lib/timezones";

export const instant = false;

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardView formattedToday="Loading date..." />}>
      <RequestTimeDashboard />
    </Suspense>
  );
}

async function RequestTimeDashboard() {
  await connection();
  const formattedToday = formatKampalaDate(getKampalaDayRangeUtc().startUtc);

  return <DashboardView formattedToday={formattedToday} />;
}
