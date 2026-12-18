import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { CashManager } from "@/components/cash/cash-manager";
import { prisma } from "@/lib/prisma";
import { formatKampalaDateTime } from "@/lib/timezones";

export const instant = false;

export default function CashPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Cash &amp; Shifts
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Open and reconcile a cash session, with an audit trail for every movement.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading cash session...</p>}>
        <CashData />
      </Suspense>
    </div>
  );
}

async function CashData() {
  await connection();

  const activeSession = await prisma.cashSession.findFirst({
    where: { status: "OPEN" },
    orderBy: { openedAt: "desc" },
    select: {
      id: true,
      openedAt: true,
      openingBalance: true,
      expectedClosingCash: true,
      notes: true,
    },
  });

  const [movements, recentSessions] = await Promise.all([
    activeSession
      ? prisma.cashMovement.findMany({
          where: { cashSessionId: activeSession.id },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            type: true,
            amount: true,
            description: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
    prisma.cashSession.findMany({
      where: { status: "CLOSED" },
      orderBy: { closedAt: "desc" },
      take: 10,
      select: {
        id: true,
        openedAt: true,
        closedAt: true,
        openingBalance: true,
        expectedClosingCash: true,
        actualCashCount: true,
        discrepancyAmount: true,
      },
    }),
  ]);

  return (
    <CashManager
      activeSession={
        activeSession
          ? {
              ...activeSession,
              openedAt: formatKampalaDateTime(activeSession.openedAt),
              openingBalance: activeSession.openingBalance.toString(),
              expectedClosingCash: activeSession.expectedClosingCash.toString(),
            }
          : null
      }
      movements={movements.map((movement) => ({
        ...movement,
        amount: movement.amount.toString(),
        createdAt: formatKampalaDateTime(movement.createdAt),
      }))}
      recentSessions={recentSessions.map((session) => ({
        id: session.id,
        openedAt: formatKampalaDateTime(session.openedAt),
        closedAt: session.closedAt
          ? formatKampalaDateTime(session.closedAt)
          : "—",
        openingBalance: session.openingBalance.toString(),
        expectedClosingCash: session.expectedClosingCash.toString(),
        actualCashCount: session.actualCashCount?.toString() ?? "—",
        discrepancyAmount: session.discrepancyAmount?.toString() ?? "—",
      }))}
      requestKeys={{ open: randomUUID(), movement: randomUUID(), close: randomUUID() }}
    />
  );
}
