import { randomUUID } from "node:crypto";
import { Prisma } from "../../../generated/prisma/client";

export interface JournalLineInput {
  accountCode: string;
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  memo?: string;
}

interface PostJournalEntryInput {
  description: string;
  sourceType: string;
  sourceId: string;
  idempotencyKey: string;
  createdById: string | null;
  lines: JournalLineInput[];
}

function assertSamePosting(
  existingLines: Array<{
    account: { code: string };
    debit: Prisma.Decimal;
    credit: Prisma.Decimal;
  }>,
  expectedLines: JournalLineInput[]
) {
  const expected = new Map<
    string,
    { debit: Prisma.Decimal; credit: Prisma.Decimal }
  >();
  for (const line of expectedLines) {
    const balance = expected.get(line.accountCode) ?? {
      debit: new Prisma.Decimal(0),
      credit: new Prisma.Decimal(0),
    };
    balance.debit = balance.debit.plus(line.debit);
    balance.credit = balance.credit.plus(line.credit);
    expected.set(line.accountCode, balance);
  }

  const existing = new Map<
    string,
    { debit: Prisma.Decimal; credit: Prisma.Decimal }
  >();
  for (const line of existingLines) {
    const balance = existing.get(line.account.code) ?? {
      debit: new Prisma.Decimal(0),
      credit: new Prisma.Decimal(0),
    };
    balance.debit = balance.debit.plus(line.debit);
    balance.credit = balance.credit.plus(line.credit);
    existing.set(line.account.code, balance);
  }

  if (existing.size !== expected.size) {
    throw new Error("Idempotency key already belongs to a different journal posting.");
  }

  for (const [accountCode, balance] of expected) {
    const existingBalance = existing.get(accountCode);
    if (
      !existingBalance ||
      !existingBalance.debit.equals(balance.debit) ||
      !existingBalance.credit.equals(balance.credit)
    ) {
      throw new Error("Idempotency key already belongs to a different journal posting.");
    }
  }
}

export async function postJournalEntry(
  tx: Prisma.TransactionClient,
  input: PostJournalEntryInput
): Promise<string> {
  if (!input.idempotencyKey.trim()) {
    throw new Error("Journal entries require an idempotency key.");
  }

  const lines = input.lines.filter(
    (line) => !line.debit.isZero() || !line.credit.isZero()
  );
  if (lines.length < 2) {
    throw new Error("A journal entry must have at least two non-zero lines.");
  }

  let totalDebit = new Prisma.Decimal(0);
  let totalCredit = new Prisma.Decimal(0);
  for (const line of lines) {
    if (
      !line.debit.isFinite() ||
      !line.credit.isFinite() ||
      line.debit.isNegative() ||
      line.credit.isNegative() ||
      (line.debit.greaterThan(0) && line.credit.greaterThan(0))
    ) {
      throw new Error("Journal lines must contain non-negative debit or credit amounts.");
    }
    totalDebit = totalDebit.plus(line.debit);
    totalCredit = totalCredit.plus(line.credit);
  }

  if (totalDebit.isZero() || !totalDebit.equals(totalCredit)) {
    throw new Error("Journal entry debits and credits must be equal and greater than zero.");
  }

  const accountCodes = [...new Set(lines.map((line) => line.accountCode))];
  const accounts = await tx.account.findMany({
    where: { code: { in: accountCodes }, isActive: true },
    select: { id: true, code: true },
  });
  const accountIds = new Map(accounts.map((account) => [account.code, account.id]));
  const missingAccounts = accountCodes.filter((code) => !accountIds.has(code));
  if (missingAccounts.length > 0) {
    throw new Error(
      `Cannot post journal entry; active account(s) missing: ${missingAccounts.join(", ")}.`
    );
  }

  const inserted = await tx.journalEntry.createMany({
    data: [
      {
        entryNumber: `JRN-${randomUUID().toUpperCase()}`,
        description: input.description,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        idempotencyKey: input.idempotencyKey,
        createdById: input.createdById,
      },
    ],
    skipDuplicates: true,
  });

  const entry = await tx.journalEntry.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: {
      id: true,
      sourceId: true,
      sourceType: true,
      lines: {
        select: {
          debit: true,
          credit: true,
          account: { select: { code: true } },
        },
      },
    },
  });
  if (!entry) {
    throw new Error("Journal entry could not be found after posting.");
  }
  if (entry.sourceId !== input.sourceId || entry.sourceType !== input.sourceType) {
    throw new Error("Idempotency key already belongs to a different journal source.");
  }

  if (inserted.count === 1) {
    const journalLines = lines.map((line) => {
      const accountId = accountIds.get(line.accountCode);
      if (!accountId) {
        throw new Error(`Account ${line.accountCode} is unavailable for journal posting.`);
      }

      return {
        journalEntryId: entry.id,
        accountId,
        debit: line.debit,
        credit: line.credit,
        memo: line.memo,
      };
    });
    await tx.journalLine.createMany({
      data: journalLines,
    });
    return entry.id;
  }

  const existingDebit = entry.lines.reduce(
    (total, line) => total.plus(line.debit),
    new Prisma.Decimal(0)
  );
  const existingCredit = entry.lines.reduce(
    (total, line) => total.plus(line.credit),
    new Prisma.Decimal(0)
  );
  if (
    entry.lines.length < 2 ||
    existingDebit.isZero() ||
    !existingDebit.equals(existingCredit)
  ) {
    throw new Error("Existing journal entry is not balanced.");
  }
  assertSamePosting(entry.lines, lines);

  return entry.id;
}
