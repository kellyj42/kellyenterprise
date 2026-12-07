import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../prisma";
import { recordExpenseInTransaction } from "./record-expense";

after(async () => {
  await prisma.$disconnect();
});

test("expense, cash movement, and balanced journal roll back together", async () => {
  const [database] = await prisma.$queryRaw<Array<{ database: string }>>`
    SELECT current_database() AS database
  `;
  assert.ok(
    database?.database === "test" || database?.database.endsWith("_test"),
    "Integration tests require a database named 'test' or ending in '_test'."
  );

  const category = await prisma.expenseCategory.findFirst({
    where: { isActive: true },
    select: { id: true },
  });
  assert.ok(category, "Seed an active expense category before running this test.");

  const rollbackError = new Error("rollback expense integration test");
  let expenseId: string | null = null;
  let sessionId: string | null = null;

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      const session = await tx.cashSession.create({
        data: { openingBalance: "500", expectedClosingCash: "500" },
        select: { id: true },
      });
      sessionId = session.id;
      await tx.cashMovement.create({
        data: {
          cashSessionId: session.id,
          type: "OPENING_FLOAT",
          amount: "500",
          description: "Test opening float",
        },
      });

      const expense = await recordExpenseInTransaction(tx, {
        expenseCategoryId: category.id,
        description: "Test expense",
        amount: new Prisma.Decimal("75.50"),
        createdById: null,
      });
      expenseId = expense.id;

      const savedExpense = await tx.expense.findUniqueOrThrow({
        where: { id: expense.id },
        include: {
          journalEntry: {
            include: { lines: { include: { account: true } } },
          },
        },
      });
      assert.equal(savedExpense.expenseNumber, expense.expenseNumber);
      assert.ok(savedExpense.journalEntry);
      const debit = savedExpense.journalEntry.lines.reduce(
        (total, line) => total.plus(line.debit),
        new Prisma.Decimal(0)
      );
      const credit = savedExpense.journalEntry.lines.reduce(
        (total, line) => total.plus(line.credit),
        new Prisma.Decimal(0)
      );
      assert.ok(debit.equals(new Prisma.Decimal("75.50")));
      assert.ok(credit.equals(debit));
      assert.deepEqual(
        savedExpense.journalEntry.lines
          .map((line) => [line.account.code, line.debit.toString(), line.credit.toString()])
          .sort((left, right) => left[0].localeCompare(right[0])),
        [
          ["1000", "0", "75.5"],
          ["6000", "75.5", "0"],
        ]
      );

      const cashMovement = await tx.cashMovement.findFirstOrThrow({
        where: { referenceType: "EXPENSE", referenceId: expense.id },
        select: { amount: true, journalEntryId: true },
      });
      assert.equal(cashMovement.amount.toString(), "-75.5");
      assert.equal(cashMovement.journalEntryId, savedExpense.journalEntry.id);

      const updatedSession = await tx.cashSession.findUniqueOrThrow({
        where: { id: session.id },
        select: { expectedClosingCash: true },
      });
      assert.equal(updatedSession.expectedClosingCash.toString(), "424.5");
      throw rollbackError;
    }),
    (error: unknown) =>
      error instanceof Error && error.message === rollbackError.message
  );

  assert.ok(expenseId);
  assert.ok(sessionId);
  assert.equal(await prisma.expense.count({ where: { id: expenseId } }), 0);
  assert.equal(
    await prisma.journalEntry.count({
      where: { idempotencyKey: `expense:${expenseId}` },
    }),
    0
  );
  assert.equal(await prisma.cashSession.count({ where: { id: sessionId } }), 0);
});
