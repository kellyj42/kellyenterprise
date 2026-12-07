import { Suspense } from "react";
import { connection } from "next/server";
import { ExpenseManager } from "@/components/expenses/expense-manager";
import { formatKampalaDateTime } from "@/lib/timezones";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default function ExpensesPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Expenses
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Record operating expenses, track cash out, and post them to the ledger.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading expenses...</p>}>
        <ExpenseData />
      </Suspense>
    </div>
  );
}

async function ExpenseData() {
  await connection();
  const [categories, cashSession, expenses] = await Promise.all([
    prisma.expenseCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.cashSession.findFirst({
      where: { status: "OPEN" },
      orderBy: { openedAt: "desc" },
      select: { id: true },
    }),
    prisma.expense.findMany({
      orderBy: { expenseDate: "desc" },
      take: 50,
      select: {
        id: true,
        expenseNumber: true,
        description: true,
        amount: true,
        expenseDate: true,
        referenceNote: true,
        category: { select: { name: true } },
        journalEntry: { select: { entryNumber: true } },
      },
    }),
  ]);

  return (
    <ExpenseManager
      categories={categories}
      hasOpenSession={Boolean(cashSession)}
      expenses={expenses.map((expense) => ({
        id: expense.id,
        expenseNumber: expense.expenseNumber,
        description: expense.description,
        amount: expense.amount.toString(),
        expenseDate: formatKampalaDateTime(expense.expenseDate),
        category: expense.category.name,
        referenceNote: expense.referenceNote,
        journalEntryNumber: expense.journalEntry?.entryNumber ?? null,
      }))}
    />
  );
}
