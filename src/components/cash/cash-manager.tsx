"use client";

import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  closeCashSession,
  openCashSession,
  recordCashMovement,
} from "../../../app/(app)/cash/actions";
import { initialFormActionState } from "@/lib/form-action-state";
import { formatUGX } from "@/lib/currency";

interface CashManagerProps {
  requestKeys: { open: string; movement: string; close: string };
  activeSession: {
    id: string;
    openedAt: string;
    openingBalance: string;
    expectedClosingCash: string;
    notes: string | null;
  } | null;
  movements: Array<{
    id: string;
    type: string;
    amount: string;
    description: string;
    createdAt: string;
  }>;
  recentSessions: Array<{
    id: string;
    openedAt: string;
    closedAt: string;
    openingBalance: string;
    expectedClosingCash: string;
    actualCashCount: string;
    discrepancyAmount: string;
  }>;
}

function ActionMessage({
  error,
  message,
}: {
  error: boolean;
  message: string;
}) {
  if (!message) return null;

  return (
    <p
      role={error ? "alert" : "status"}
      className={`mt-3 text-sm ${error ? "text-red-600" : "text-emerald-700"}`}
    >
      {message}
    </p>
  );
}

function formatMovementType(type: string) {
  return type
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

export function CashManager({
  requestKeys,
  activeSession,
  movements,
  recentSessions,
}: CashManagerProps) {
  const [actualCashCount, setActualCashCount] = useState("");
  const [openState, openAction, openPending] = useActionState(
    openCashSession,
    initialFormActionState
  );
  const [movementState, movementAction, movementPending] = useActionState(
    recordCashMovement,
    initialFormActionState
  );
  const [closeState, closeAction, closePending] = useActionState(
    closeCashSession,
    initialFormActionState
  );
  const expectedCashCents = Math.round(
    Number(activeSession?.expectedClosingCash ?? 0) * 100
  );
  const actualCashCents =
    actualCashCount === "" || !Number.isFinite(Number(actualCashCount))
      ? null
      : Math.round(Number(actualCashCount) * 100);
  const cashDifference =
    actualCashCents === null ? null : actualCashCents - expectedCashCents;
  const cashDifferenceStyle =
    cashDifference === null
      ? "border-gray-200 bg-gray-50 text-gray-700"
      : cashDifference < 0
        ? "border-red-200 bg-red-50 text-red-800"
        : cashDifference === 0
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-amber-200 bg-amber-50 text-amber-900";

  return (
    <div className="space-y-6">
      {activeSession ? (
        <>
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-gray-900">
                    Active cash session
                  </h2>
                  <Badge tone="success">Open</Badge>
                </div>
                <p className="mt-1 text-sm text-gray-500">
                  Opened {activeSession.openedAt}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Expected closing cash</p>
                <p className="mt-1 text-xl font-bold text-gray-900">
                  {formatUGX(activeSession.expectedClosingCash)}
                </p>
              </div>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Opening float</p>
                <p className="mt-1 font-semibold text-gray-900">
                  {formatUGX(activeSession.openingBalance)}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Session notes</p>
                <p className="mt-1 text-sm text-gray-900">
                  {activeSession.notes || "No notes"}
                </p>
              </div>
            </div>
          </Card>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader
                title="Record cash movement"
                description="Owner deposits, withdrawals, and cash corrections are added to the audit trail."
              />
              <form action={movementAction} className="space-y-4">
                <input type="hidden" name="requestKey" value={requestKeys.movement} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="movementType"
                      className="mb-1 block text-xs font-semibold text-gray-700"
                    >
                      Movement type
                    </label>
                    <select
                      id="movementType"
                      name="type"
                      defaultValue="OWNER_CONTRIBUTION"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                    >
                      <option value="OWNER_CONTRIBUTION">Owner contribution</option>
                      <option value="OWNER_WITHDRAWAL">Owner withdrawal</option>
                      <option value="ADJUSTMENT">Cash adjustment</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="movementDirection"
                      className="mb-1 block text-xs font-semibold text-gray-700"
                    >
                      Direction
                    </label>
                    <select
                      id="movementDirection"
                      name="direction"
                      defaultValue="IN"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                    >
                      <option value="IN">Cash in</option>
                      <option value="OUT">Cash out</option>
                    </select>
                  </div>
                </div>
                <Input
                  id="movementAmount"
                  name="amount"
                  label="Amount (UGX)"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                />
                <div>
                  <label
                    htmlFor="movementDescription"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Description
                  </label>
                  <textarea
                    id="movementDescription"
                    name="description"
                    required
                    minLength={3}
                    maxLength={250}
                    rows={2}
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                    placeholder="Describe this cash movement"
                  />
                </div>
                <Button type="submit" disabled={movementPending}>
                  {movementPending ? "Recording..." : "Record movement"}
                </Button>
                <ActionMessage
                  error={movementState.error}
                  message={movementState.message}
                />
              </form>
            </Card>

            <Card>
              <CardHeader
                title="Close and reconcile"
                description="Count the cash drawer and compare it with the expected balance."
              />
              <form action={closeAction} className="space-y-4">
                <input type="hidden" name="requestKey" value={requestKeys.close} />
                <Input
                  id="actualCashCount"
                  name="actualCashCount"
                  label="Actual cash counted (UGX)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={actualCashCount}
                  onChange={(event) => setActualCashCount(event.target.value)}
                  required
                />
                <div
                  aria-live="polite"
                  className={`rounded-xl border p-3 text-sm ${cashDifferenceStyle}`}
                >
                  <p>
                    Expected cash:{" "}
                    <span className="font-bold">
                      {formatUGX(activeSession.expectedClosingCash)}
                    </span>
                  </p>
                  {cashDifference === null ? (
                    <p className="mt-1 text-xs">
                      Enter the counted cash to see the difference.
                    </p>
                  ) : cashDifference < 0 ? (
                    <p className="mt-1">
                      Short by{" "}
                      <span className="font-bold">
                        {formatUGX((Math.abs(cashDifference) / 100).toFixed(2))}
                      </span>
                    </p>
                  ) : cashDifference === 0 ? (
                    <p className="mt-1 font-semibold">
                      Count matches the expected cash.
                    </p>
                  ) : (
                    <p className="mt-1">
                      Over by{" "}
                      <span className="font-bold">
                        {formatUGX((cashDifference / 100).toFixed(2))}
                      </span>
                    </p>
                  )}
                </div>
                <Input
                  id="closeNotes"
                  name="notes"
                  label="Closing notes (optional)"
                  maxLength={250}
                />
                <Button type="submit" variant="danger" disabled={closePending}>
                  {closePending ? "Closing session..." : "Close cash session"}
                </Button>
                <ActionMessage
                  error={closeState.error}
                  message={closeState.message}
                />
              </form>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Session movements"
              description={`${movements.length} movement${movements.length === 1 ? "" : "s"}`}
            />
            {movements.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No cash movements recorded.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Description</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {movements.map((movement) => (
                      <tr key={movement.id}>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {movement.createdAt}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {formatMovementType(movement.type)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {movement.description}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                          {Number(movement.amount) > 0 ? "+" : ""}
                          {formatUGX(movement.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader
            title="Open a cash session"
            description="Enter the starting float before accepting or recording cash."
          />
          <form action={openAction} className="max-w-xl space-y-4">
            <input type="hidden" name="requestKey" value={requestKeys.open} />
            <Input
              id="openingBalance"
              name="openingBalance"
              label="Opening float (UGX)"
              type="number"
              min="0"
              step="0.01"
              defaultValue="0"
              required
            />
            <Input
              id="openingNotes"
              name="notes"
              label="Opening notes (optional)"
              maxLength={250}
            />
            <Button type="submit" disabled={openPending}>
              {openPending ? "Opening session..." : "Open cash session"}
            </Button>
            <ActionMessage
              error={openState.error}
              message={openState.message}
            />
          </form>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Recent closed sessions"
          description="Latest reconciliations"
        />
        {recentSessions.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            No closed cash sessions yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Opened</th>
                  <th className="px-4 py-3 font-semibold">Closed</th>
                  <th className="px-4 py-3 text-right font-semibold">Opening</th>
                  <th className="px-4 py-3 text-right font-semibold">Expected</th>
                  <th className="px-4 py-3 text-right font-semibold">Counted</th>
                  <th className="px-4 py-3 text-right font-semibold">Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentSessions.map((session) => (
                  <tr key={session.id}>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {session.openedAt}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {session.closedAt}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-700">
                      {formatUGX(session.openingBalance)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-700">
                      {formatUGX(session.expectedClosingCash)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-700">
                      {session.actualCashCount === "—"
                        ? session.actualCashCount
                        : formatUGX(session.actualCashCount)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                      {session.discrepancyAmount === "—"
                        ? session.discrepancyAmount
                        : formatUGX(session.discrepancyAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
