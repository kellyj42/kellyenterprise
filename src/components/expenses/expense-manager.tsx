"use client";

import { useActionState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { recordExpense } from "../../../app/(app)/expenses/actions";
import { formatUGX } from "@/lib/currency";
import { initialFormActionState } from "@/lib/form-action-state";
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/lib/settings/system-settings";

interface ExpenseManagerProps {
  requestKey: string;
  categories: Array<{ id: string; name: string }>;
  hasOpenSession: boolean;
  enabledPaymentMethods: PaymentMethod[];
  expenses: Array<{
    id: string;
    expenseNumber: string;
    description: string;
    amount: string;
    paymentMethod:
      | "CASH"
      | "BANK_TRANSFER"
      | "MOBILE_MONEY"
      | "MTN_MOBILE_MONEY"
      | "AIRTEL_MONEY";
    expenseDate: string;
    category: string;
    referenceNote: string | null;
    journalEntryNumber: string | null;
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

export function ExpenseManager({
  requestKey,
  categories,
  hasOpenSession,
  enabledPaymentMethods,
  expenses,
}: ExpenseManagerProps) {
  const [state, action, pending] = useActionState(
    recordExpense,
    initialFormActionState
  );

  return (
    <div className="space-y-6">
      <Card>
        <details open={!hasOpenSession || categories.length === 0}>
          <summary className="mb-4 cursor-pointer list-inside text-base font-bold text-gray-900">
            Record an expense
            <span className="mt-0.5 block pl-5 text-xs font-normal text-gray-500">
              Cash expenses update the active shift. Bank, MTN, and Airtel
              payments post to their respective ledger accounts.
            </span>
          </summary>
        {categories.length === 0 ? (
          <p className="text-sm text-amber-800">
            No active expense categories are configured. Run the database seed
            to add the default categories.
          </p>
        ) : (
          <form action={action} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="requestKey" value={requestKey} />
            {!hasOpenSession &&
              enabledPaymentMethods.includes("CASH") && (
              <p className="text-sm text-amber-800 sm:col-span-2">
                Cash expenses require an open cash session. Other enabled
                payment methods do not.
              </p>
              )}
            {enabledPaymentMethods.length === 0 && (
              <p role="alert" className="text-sm text-amber-800 sm:col-span-2">
                All payment methods are disabled. Re-enable one in Settings to
                record expenses.
              </p>
            )}
            <div>
              <label
                htmlFor="expenseCategoryId"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Category
              </label>
              <select
                id="expenseCategoryId"
                name="expenseCategoryId"
                required
                defaultValue=""
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
              >
                <option value="" disabled>
                  Select a category
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="expensePaymentMethod"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Paid from
              </label>
              <select
                id="expensePaymentMethod"
                name="paymentMethod"
                required
                defaultValue={enabledPaymentMethods[0] ?? ""}
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
              >
                {enabledPaymentMethods.length === 0 && (
                  <option value="">No payment methods enabled</option>
                )}
                {enabledPaymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {PAYMENT_METHOD_LABELS[method]}
                  </option>
                ))}
              </select>
            </div>
            <Input
              id="expenseAmount"
              name="amount"
              label="Amount (UGX)"
              type="number"
              min="1"
              step="1"
              required
            />
            <div className="sm:col-span-2">
              <label
                htmlFor="expenseDescription"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Description
              </label>
              <textarea
                id="expenseDescription"
                name="description"
                required
                minLength={3}
                maxLength={250}
                rows={2}
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                placeholder="What was the payment for?"
              />
            </div>
            <Input
              id="expenseReference"
              name="referenceNote"
              label="Reference (optional)"
              maxLength={250}
            />
            <div className="sm:col-span-2">
              <Button
                type="submit"
                disabled={pending || enabledPaymentMethods.length === 0}
              >
                {pending ? "Recording expense..." : "Record expense"}
              </Button>
              <ActionMessage error={state.error} message={state.message} />
            </div>
          </form>
        )}
        </details>
      </Card>

      <Card>
        <CardHeader
          title="Recent expenses"
          description="Expenses are retained with their journal-entry reference."
        />
        {expenses.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            No expenses recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Expense</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Category / Details</th>
                  <th className="px-4 py-3 font-semibold">Paid from</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="px-4 py-3 text-right font-semibold">Ledger</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {expenses.map((expense) => (
                  <tr key={expense.id}>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-900">
                      {expense.expenseNumber}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {expense.expenseDate}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-gray-800">
                        {expense.description}
                      </p>
                      <p className="text-xs text-gray-500">
                        {expense.category}
                        {expense.referenceNote
                          ? ` · ${expense.referenceNote}`
                          : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {PAYMENT_METHOD_LABELS[expense.paymentMethod]}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                      {formatUGX(expense.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {expense.journalEntryNumber ? (
                        <Badge tone="success">{expense.journalEntryNumber}</Badge>
                      ) : (
                        <Badge tone="warning">Not posted</Badge>
                      )}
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
