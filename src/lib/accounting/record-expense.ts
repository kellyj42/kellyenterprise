import { randomUUID } from "node:crypto";
import { Prisma } from "../../../generated/prisma/client";
import { postJournalEntry } from "./post-journal-entry";

interface RecordExpenseInput {
  expenseCategoryId: string;
  description: string;
  amount: Prisma.Decimal;
  referenceNote?: string | null;
  createdById: string | null;
}

export async function recordExpenseInTransaction(
  tx: Prisma.TransactionClient,
  input: RecordExpenseInput
): Promise<{ id: string; expenseNumber: string }> {
  if (!input.amount.isFinite() || !input.amount.greaterThan(0)) {
    throw new Error("Expense amount must be greater than zero.");
  }

  const [category, cashSession] = await Promise.all([
    tx.expenseCategory.findFirst({
      where: { id: input.expenseCategoryId, isActive: true },
      select: { id: true },
    }),
    tx.cashSession.findFirst({
      where: { status: "OPEN" },
      orderBy: { openedAt: "desc" },
      select: { id: true },
    }),
  ]);
  if (!category) {
    throw new Error("Choose an active expense category.");
  }
  if (!cashSession) {
    throw new Error("Open a cash session before recording an expense.");
  }

  const movementTotal = await tx.cashMovement.aggregate({
    where: { cashSessionId: cashSession.id },
    _sum: { amount: true },
  });
  const cashBalance = movementTotal._sum.amount ?? new Prisma.Decimal(0);
  if (input.amount.greaterThan(cashBalance)) {
    throw new Error("Expense cannot exceed the current session cash balance.");
  }

  const expenseNumber = `EXP-${randomUUID().slice(0, 8).toUpperCase()}`;
  const expense = await tx.expense.create({
    data: {
      expenseNumber,
      expenseCategoryId: category.id,
      description: input.description,
      amount: input.amount,
      paymentMethod: "CASH",
      referenceNote: input.referenceNote || null,
      createdById: input.createdById,
    },
    select: { id: true },
  });
  const cashMovement = await tx.cashMovement.create({
    data: {
      cashSessionId: cashSession.id,
      type: "EXPENSE_OUT",
      amount: input.amount.negated(),
      description: input.description,
      referenceType: "EXPENSE",
      referenceId: expense.id,
      createdById: input.createdById,
    },
    select: { id: true },
  });
  const journalEntryId = await postJournalEntry(tx, {
    description: `Expense ${expenseNumber}: ${input.description}`,
    sourceType: "EXPENSE",
    sourceId: expense.id,
    idempotencyKey: `expense:${expense.id}`,
    createdById: input.createdById,
    lines: [
      {
        accountCode: "6000",
        debit: input.amount,
        credit: new Prisma.Decimal(0),
      },
      {
        accountCode: "1000",
        debit: new Prisma.Decimal(0),
        credit: input.amount,
      },
    ],
  });

  await Promise.all([
    tx.cashSession.update({
      where: { id: cashSession.id },
      data: { expectedClosingCash: cashBalance.minus(input.amount) },
    }),
    tx.expense.update({
      where: { id: expense.id },
      data: { journalEntryId },
    }),
    tx.cashMovement.update({
      where: { id: cashMovement.id },
      data: { journalEntryId },
    }),
  ]);

  return { id: expense.id, expenseNumber };
}
