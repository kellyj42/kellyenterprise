import { randomUUID } from "node:crypto";
import { PaymentMethod, Prisma } from "../../../generated/prisma/client";
import { postJournalEntry } from "./post-journal-entry";
import { writeAuditLog } from "@/lib/audit-log";
import { claimIdempotencyKey, completeIdempotencyKey } from "./idempotency";
import {
  isPaymentMethodEnabled,
  PAYMENT_METHOD_ACCOUNT_CODES,
  SYSTEM_SETTINGS_SELECT,
} from "@/lib/settings/system-settings";

interface RecordExpenseInput {
  expenseCategoryId: string;
  description: string;
  amount: Prisma.Decimal;
  paymentMethod: PaymentMethod;
  referenceNote?: string | null;
  createdById: string | null;
  requestKey?: string;
}

export async function recordExpenseInTransaction(
  tx: Prisma.TransactionClient,
  input: RecordExpenseInput
): Promise<{ id: string; expenseNumber: string; alreadyRecorded?: boolean }> {
  if (input.requestKey) {
    const previous = await tx.idempotencyRequest.findUnique({
      where: { requestKey: input.requestKey },
      select: { operation: true, sourceId: true },
    });
    if (previous) {
      if (previous.operation !== "EXPENSE" || !previous.sourceId) {
        throw new Error("This request key was already used for another operation.");
      }
      const existingExpense = await tx.expense.findUniqueOrThrow({
        where: { id: previous.sourceId },
        select: { id: true, expenseNumber: true },
      });
      return { ...existingExpense, alreadyRecorded: true };
    }
  }
  if (
    !input.amount.isFinite() ||
    !input.amount.greaterThan(0) ||
    !input.amount.isInteger()
  ) {
    throw new Error("Expense amount must be a whole UGX amount greater than zero.");
  }

  const category = await tx.expenseCategory.findFirst({
    where: { id: input.expenseCategoryId, isActive: true },
    select: { id: true },
  });
  if (!category) {
    throw new Error("Choose an active expense category.");
  }

  const settings = await tx.businessSettings.findUniqueOrThrow({
    where: { id: "default" },
    select: SYSTEM_SETTINGS_SELECT,
  });
  if (!isPaymentMethodEnabled(settings, input.paymentMethod)) {
    throw new Error(`Payment method ${input.paymentMethod} is disabled in Settings.`);
  }

  const cashSession =
    input.paymentMethod === PaymentMethod.CASH
      ? await tx.cashSession.findFirst({
          where: { status: "OPEN" },
          orderBy: { openedAt: "desc" },
          select: { id: true },
        })
      : null;

  let cashBalance: Prisma.Decimal | null = null;
  if (input.paymentMethod === PaymentMethod.CASH) {
    if (!cashSession) {
      throw new Error("Open a cash session before recording a cash expense.");
    }

    const movementTotal = await tx.cashMovement.aggregate({
      where: { cashSessionId: cashSession.id },
      _sum: { amount: true },
    });
    cashBalance = movementTotal._sum.amount ?? new Prisma.Decimal(0);
    if (input.amount.greaterThan(cashBalance)) {
      throw new Error("Expense cannot exceed the current session cash balance.");
    }
  }

  if (input.requestKey) {
    await claimIdempotencyKey(tx, input.requestKey, "EXPENSE");
  }

  const expenseNumber = `EXP-${randomUUID().slice(0, 8).toUpperCase()}`;
  const expense = await tx.expense.create({
    data: {
      expenseNumber,
      expenseCategoryId: category.id,
      description: input.description,
      amount: input.amount,
      paymentMethod: input.paymentMethod,
      referenceNote: input.referenceNote || null,
      createdById: input.createdById,
    },
    select: { id: true },
  });
  const cashMovement =
    cashSession === null
      ? null
      : await tx.cashMovement.create({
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
        accountCode: PAYMENT_METHOD_ACCOUNT_CODES[input.paymentMethod],
        debit: new Prisma.Decimal(0),
        credit: input.amount,
      },
    ],
  });

  await tx.expense.update({
    where: { id: expense.id },
    data: { journalEntryId },
  });
  if (cashSession && cashBalance) {
    await tx.cashSession.update({
      where: { id: cashSession.id },
      data: { expectedClosingCash: cashBalance.minus(input.amount) },
    });
  }
  if (cashMovement) {
    await tx.cashMovement.update({
      where: { id: cashMovement.id },
      data: { journalEntryId },
    });
  }
  await writeAuditLog(tx, {
    userId: input.createdById,
    action: "EXPENSE_RECORDED",
    entityType: "Expense",
    entityId: expense.id,
    details: { expenseNumber, amount: input.amount.toString(), paymentMethod: input.paymentMethod, categoryId: category.id },
  });

  if (input.requestKey) {
    await completeIdempotencyKey(tx, input.requestKey, expense.id);
  }

  return { id: expense.id, expenseNumber };
}
