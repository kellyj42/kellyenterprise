import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../prisma";
import { postJournalEntry } from "./post-journal-entry";

after(async () => {
  await prisma.$disconnect();
});

test("journal postings balance, deduplicate, and roll back with their transaction", async () => {
  const [database] = await prisma.$queryRaw<Array<{ database: string }>>`
    SELECT current_database() AS database
  `;
  assert.ok(
    database?.database === "test" || database?.database.endsWith("_test"),
    "Integration tests require a database named 'test' or ending in '_test'."
  );

  const sourceId = randomUUID();
  const idempotencyKey = `test:${sourceId}`;
  const amount = new Prisma.Decimal("250.50");
  const rollbackError = new Error("rollback ledger integration test");

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      const input = {
        description: "Ledger integration test",
        sourceType: "TEST",
        sourceId,
        idempotencyKey,
        createdById: null,
        lines: [
          {
            accountCode: "1000",
            debit: amount,
            credit: new Prisma.Decimal(0),
          },
          {
            accountCode: "4000",
            debit: new Prisma.Decimal(0),
            credit: amount,
          },
        ],
      };

      const firstId = await postJournalEntry(tx, input);
      const duplicateId = await postJournalEntry(tx, input);
      assert.equal(duplicateId, firstId);

      const entry = await tx.journalEntry.findUniqueOrThrow({
        where: { idempotencyKey },
        include: { lines: true },
      });
      assert.equal(entry.lines.length, 2);
      const debits = entry.lines.reduce(
        (total, line) => total.plus(line.debit),
        new Prisma.Decimal(0)
      );
      const credits = entry.lines.reduce(
        (total, line) => total.plus(line.credit),
        new Prisma.Decimal(0)
      );
      assert.ok(debits.equals(amount));
      assert.ok(credits.equals(amount));
      assert.equal(
        await tx.journalEntry.count({ where: { idempotencyKey } }),
        1
      );

      throw rollbackError;
    }),
    (error: unknown) =>
      error instanceof Error &&
      error.message === rollbackError.message
  );

  assert.equal(
    await prisma.journalEntry.count({ where: { idempotencyKey } }),
    0
  );
});
