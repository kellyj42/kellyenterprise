"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import {
  cashMovementSchema,
  closeCashSessionSchema,
  openCashSessionSchema,
} from "@/schemas";
import { getSession } from "@/lib/auth";
import {
  claimIdempotencyKey,
  completeIdempotencyKey,
  findIdempotencyReplay,
  isUniqueConstraintError,
} from "@/lib/accounting/idempotency";
import { postJournalEntry } from "@/lib/accounting/post-journal-entry";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { requestKeySchema } from "@/schemas/common";
import type { FormActionState } from "@/lib/form-action-state";

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

function isSerializationConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

export async function openCashSession(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = openCashSessionSchema.safeParse({
    openingBalance: getText(formData, "openingBalance"),
    notes: getText(formData, "notes"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));

  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page and try opening the cash session again."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid opening balance.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const request = await claimIdempotencyKey(
          tx,
          requestKey.data,
          "CASH_SESSION_OPEN"
        );
        if (request.replayed) {
          return { error: false, message: "Cash session was already opened." };
        }
        const existing = await tx.cashSession.findFirst({
          where: { status: "OPEN" },
          select: { id: true },
        });
        if (existing) {
          await tx.idempotencyRequest.delete({ where: { requestKey: requestKey.data } });
          return { error: true, message: "A cash session is already open." };
        }

        const openingBalance = new Prisma.Decimal(parsed.data.openingBalance);
        const previousClosedSession = await tx.cashSession.findFirst({
          where: { status: "CLOSED" },
          orderBy: { closedAt: "desc" },
          select: { actualCashCount: true, expectedClosingCash: true },
        });
        const carriedCash = previousClosedSession?.actualCashCount ?? previousClosedSession?.expectedClosingCash;
        if (carriedCash && !openingBalance.equals(carriedCash)) {
          await tx.idempotencyRequest.delete({ where: { requestKey: requestKey.data } });
          return {
            error: true,
            message: "Opening float must match the last physical cash count. Record any contribution, withdrawal, or variance as a cash movement.",
          };
        }
        const isInitialFloat = !previousClosedSession && openingBalance.greaterThan(0);
        const cashSession = await tx.cashSession.create({
          data: {
            openingBalance,
            expectedClosingCash: openingBalance,
            notes: parsed.data.notes || null,
            openedById: session.userId,
          },
          select: { id: true },
        });
        const openingMovement = await tx.cashMovement.create({
          data: {
            cashSessionId: cashSession.id,
            type: "OPENING_FLOAT",
            amount: openingBalance,
            description: "Opening float",
            referenceType: "CASH_SESSION",
            referenceId: cashSession.id,
            createdById: session.userId,
          },
          select: { id: true },
        });
        if (isInitialFloat) {
          const journalEntryId = await postJournalEntry(tx, {
            description: "Initial cash float",
            sourceType: "CASH_SESSION_OPENING",
            sourceId: cashSession.id,
            idempotencyKey: `cash-session-opening:${cashSession.id}`,
            createdById: session.userId,
            lines: [
              { accountCode: "1000", debit: openingBalance, credit: new Prisma.Decimal(0) },
              { accountCode: "3000", debit: new Prisma.Decimal(0), credit: openingBalance },
            ],
          });
          await tx.cashMovement.update({
            where: { id: openingMovement.id },
            data: { journalEntryId },
          });
        }
        await writeAuditLog(tx, { userId: session.userId, action: "CASH_SESSION_OPENED", entityType: "CashSession", entityId: cashSession.id, details: { openingBalance: openingBalance.toString(), initialFloatPosted: isInitialFloat } });
        await completeIdempotencyKey(tx, requestKey.data, cashSession.id);

        return { error: false, message: "Cash session opened." };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const replay = await prisma.idempotencyRequest.findUnique({
        where: { requestKey: requestKey.data },
        select: { operation: true, sourceId: true },
      });
      if (replay?.operation === "CASH_SESSION_OPEN" && replay.sourceId) {
        result = { error: false, message: "Cash session was already opened." };
      } else {
        throw error;
      }
    } else if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Another session was opened at the same time. Refresh and try again.",
      };
    } else throw error;
  }

  if (!result.error) revalidatePath("/cash");
  return result;
}

export async function recordCashMovement(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = cashMovementSchema.safeParse({
    type: getText(formData, "type"),
    direction: getText(formData, "direction"),
    amount: getText(formData, "amount"),
    description: getText(formData, "description"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));

  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page and try recording the cash movement again."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid cash movement.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const priorRequest = await tx.idempotencyRequest.findUnique({
          where: { requestKey: requestKey.data },
          select: { operation: true, sourceId: true },
        });
        if (priorRequest) {
          if (priorRequest.operation !== "CASH_MOVEMENT" || !priorRequest.sourceId) {
            return { error: true, message: "This request key was already used for another operation." };
          }
          return { error: false, message: "Cash movement was already recorded." };
        }
        const cashSession = await tx.cashSession.findFirst({
          where: { status: "OPEN" },
          orderBy: { openedAt: "desc" },
          select: { id: true },
        });
        if (!cashSession) {
          return { error: true, message: "Open a cash session first." };
        }

        const movementTotal = await tx.cashMovement.aggregate({
          where: { cashSessionId: cashSession.id },
          _sum: { amount: true },
        });
        const currentBalance =
          movementTotal._sum.amount ?? new Prisma.Decimal(0);
        const amount = new Prisma.Decimal(parsed.data.amount);
        const signedAmount =
          parsed.data.direction === "IN" ? amount : amount.negated();
        const expectedClosingCash = currentBalance.plus(signedAmount);

        if (expectedClosingCash.isNegative()) {
          return {
            error: true,
            message: "Cash out cannot exceed the session's expected cash balance.",
          };
        }

        const request = await claimIdempotencyKey(
          tx,
          requestKey.data,
          "CASH_MOVEMENT"
        );
        if (request.replayed) {
          return { error: false, message: "Cash movement was already recorded." };
        }

        const movement = await tx.cashMovement.create({
          data: {
            cashSessionId: cashSession.id,
            type: parsed.data.type,
            amount: signedAmount,
            description: parsed.data.description,
            referenceType: "MANUAL_CASH_MOVEMENT",
            createdById: session.userId,
          },
          select: { id: true },
        });
        const accountCode =
          parsed.data.type === "OWNER_CONTRIBUTION"
            ? "3000"
            : parsed.data.type === "OWNER_WITHDRAWAL"
              ? "3100"
              : "6100";
        const journalEntryId = await postJournalEntry(tx, {
          description: `${parsed.data.type.replaceAll("_", " ")} · ${parsed.data.description}`,
          sourceType: "CASH_MOVEMENT",
          sourceId: movement.id,
          idempotencyKey: `cash-movement:${movement.id}`,
          createdById: session.userId,
          lines: signedAmount.greaterThan(0)
            ? [
                { accountCode: "1000", debit: amount, credit: new Prisma.Decimal(0) },
                { accountCode, debit: new Prisma.Decimal(0), credit: amount },
              ]
            : [
                { accountCode, debit: amount, credit: new Prisma.Decimal(0) },
                { accountCode: "1000", debit: new Prisma.Decimal(0), credit: amount },
              ],
        });
        await tx.cashMovement.update({
          where: { id: movement.id },
          data: { journalEntryId },
        });
        await tx.auditLog.create({
          data: {
            userId: session.userId,
            action: "CASH_MOVEMENT_RECORDED",
            entityType: "CashMovement",
            entityId: movement.id,
            details: {
              type: parsed.data.type,
              amount: signedAmount.toString(),
              description: parsed.data.description,
              journalEntryId,
            },
          },
        });
        await tx.cashSession.update({
          where: { id: cashSession.id },
          data: { expectedClosingCash },
        });
        await completeIdempotencyKey(tx, requestKey.data, movement.id);

        return { error: false, message: "Cash movement recorded." };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "CASH_MOVEMENT");
      if (replay) result = { error: false, message: "Cash movement was already recorded." };
      else throw error;
    } else if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Cash changed during this movement. Please try again.",
      };
    } else throw error;
  }

  if (!result.error) revalidatePath("/cash");
  return result;
}

export async function closeCashSession(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = closeCashSessionSchema.safeParse({
    actualCashCount: getText(formData, "actualCashCount"),
    notes: getText(formData, "notes"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));

  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page and try closing the cash session again."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid cash count.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const priorRequest = await tx.idempotencyRequest.findUnique({
          where: { requestKey: requestKey.data },
          select: { operation: true, sourceId: true },
        });
        if (priorRequest) {
          if (priorRequest.operation !== "CASH_SESSION_CLOSE" || !priorRequest.sourceId) {
            return { error: true, message: "This request key was already used for another operation." };
          }
          return { error: false, message: "Cash session was already closed." };
        }
        const cashSession = await tx.cashSession.findFirst({
          where: { status: "OPEN" },
          orderBy: { openedAt: "desc" },
          select: { id: true },
        });
        if (!cashSession) {
          return { error: true, message: "There is no open cash session." };
        }

        const movementTotal = await tx.cashMovement.aggregate({
          where: { cashSessionId: cashSession.id },
          _sum: { amount: true },
        });
        const expectedClosingCash =
          movementTotal._sum.amount ?? new Prisma.Decimal(0);
        const actualCashCount = new Prisma.Decimal(parsed.data.actualCashCount);
        const discrepancy = actualCashCount.minus(expectedClosingCash);
        if (!discrepancy.isZero() && !parsed.data.notes?.trim()) {
          return {
            error: true,
            message: "Add a note explaining the cash difference before closing this session.",
          };
        }
        await claimIdempotencyKey(tx, requestKey.data, "CASH_SESSION_CLOSE");
        const updateResult = await tx.cashSession.updateMany({
          where: { id: cashSession.id, status: "OPEN" },
          data: {
            status: "CLOSED",
            closedAt: new Date(),
            closedById: session.userId,
            expectedClosingCash,
            actualCashCount,
            discrepancyAmount: actualCashCount.minus(expectedClosingCash),
            notes: parsed.data.notes || undefined,
          },
        });

        if (updateResult.count !== 1) {
          await tx.idempotencyRequest.delete({ where: { requestKey: requestKey.data } });
          return { error: true, message: "This cash session is already closed." };
        }
        if (!discrepancy.isZero()) {
          const movement = await tx.cashMovement.create({
            data: {
              cashSessionId: cashSession.id,
              type: "ADJUSTMENT",
              amount: discrepancy,
              description: `Cash over/short adjustment: ${parsed.data.notes}`,
              referenceType: "CASH_SESSION_RECONCILIATION",
              referenceId: cashSession.id,
              createdById: session.userId,
            },
            select: { id: true },
          });
          const amount = discrepancy.abs();
          const journalEntryId = await postJournalEntry(tx, {
            description: `Cash reconciliation ${discrepancy.isPositive() ? "overage" : "shortage"}`,
            sourceType: "CASH_RECONCILIATION",
            sourceId: cashSession.id,
            idempotencyKey: `cash-reconciliation:${cashSession.id}`,
            createdById: session.userId,
            lines: discrepancy.isPositive()
              ? [
                  { accountCode: "1000", debit: amount, credit: new Prisma.Decimal(0) },
                  { accountCode: "6100", debit: new Prisma.Decimal(0), credit: amount },
                ]
              : [
                  { accountCode: "6100", debit: amount, credit: new Prisma.Decimal(0) },
                  { accountCode: "1000", debit: new Prisma.Decimal(0), credit: amount },
                ],
          });
          await tx.cashMovement.update({
            where: { id: movement.id },
            data: { journalEntryId },
          });
        }
        await tx.auditLog.create({
          data: {
            userId: session.userId,
            action: "CASH_SESSION_CLOSED",
            entityType: "CashSession",
            entityId: cashSession.id,
            details: {
              expectedClosingCash: expectedClosingCash.toString(),
              actualCashCount: actualCashCount.toString(),
              discrepancy: discrepancy.toString(),
              notes: parsed.data.notes || null,
            },
          },
        });
        await completeIdempotencyKey(tx, requestKey.data, cashSession.id);

        return { error: false, message: "Cash session closed." };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "CASH_SESSION_CLOSE");
      if (replay) result = { error: false, message: "Cash session was already closed." };
      else throw error;
    } else if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Cash changed during closing. Refresh and try again.",
      };
    } else throw error;
  }

  if (!result.error) revalidatePath("/cash");
  return result;
}
