import { Prisma, type PrismaClient } from "../../../generated/prisma/client";

export type IdempotencyOperation =
  | "CASH_SESSION_OPEN"
  | "CASH_SESSION_CLOSE"
  | "CASH_MOVEMENT"
  | "STOCK_ADJUSTMENT"
  | "STOCKTAKE"
  | "POS_CHECKOUT"
  | "SALE_REVERSAL"
  | "PURCHASE"
  | "PURCHASE_PAYMENT"
  | "EXPENSE"
  | "PRODUCTION_BATCH";

export async function claimIdempotencyKey(
  tx: Prisma.TransactionClient,
  requestKey: string,
  operation: IdempotencyOperation
): Promise<{ replayed: true; sourceId: string } | { replayed: false }> {
  const existing = await tx.idempotencyRequest.findUnique({
    where: { requestKey },
    select: { operation: true, sourceId: true },
  });
  if (existing) {
    if (existing.operation !== operation || !existing.sourceId) {
      throw new Error("This request key was already used for another operation.");
    }
    return { replayed: true, sourceId: existing.sourceId };
  }

  await tx.idempotencyRequest.create({
    data: { requestKey, operation },
    select: { requestKey: true },
  });
  return { replayed: false };
}

export async function completeIdempotencyKey(
  tx: Prisma.TransactionClient,
  requestKey: string,
  sourceId: string
): Promise<void> {
  await tx.idempotencyRequest.update({
    where: { requestKey },
    data: { sourceId },
  });
}

export async function findIdempotencyReplay(
  prisma: PrismaClient,
  requestKey: string,
  operation: IdempotencyOperation
): Promise<{ sourceId: string } | null> {
  const existing = await prisma.idempotencyRequest.findUnique({
    where: { requestKey },
    select: { operation: true, sourceId: true },
  });
  if (!existing) return null;
  if (existing.operation !== operation || !existing.sourceId) {
    throw new Error("This request key was already used for another operation.");
  }
  return { sourceId: existing.sourceId };
}

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
