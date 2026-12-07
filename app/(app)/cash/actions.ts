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
import { prisma } from "@/lib/prisma";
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

  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid opening balance.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.cashSession.findFirst({
          where: { status: "OPEN" },
          select: { id: true },
        });
        if (existing) {
          return { error: true, message: "A cash session is already open." };
        }

        const openingBalance = new Prisma.Decimal(parsed.data.openingBalance);
        const cashSession = await tx.cashSession.create({
          data: {
            openingBalance,
            expectedClosingCash: openingBalance,
            notes: parsed.data.notes || null,
            openedById: session.userId,
          },
          select: { id: true },
        });
        await tx.cashMovement.create({
          data: {
            cashSessionId: cashSession.id,
            type: "OPENING_FLOAT",
            amount: openingBalance,
            description: "Opening float",
            referenceType: "CASH_SESSION",
            referenceId: cashSession.id,
            createdById: session.userId,
          },
        });

        return { error: false, message: "Cash session opened." };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Another session was opened at the same time. Refresh and try again.",
      };
    }
    throw error;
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

  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid cash movement.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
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

        await tx.cashMovement.create({
          data: {
            cashSessionId: cashSession.id,
            type: parsed.data.type,
            amount: signedAmount,
            description: parsed.data.description,
            referenceType: "MANUAL_CASH_MOVEMENT",
            createdById: session.userId,
          },
        });
        await tx.cashSession.update({
          where: { id: cashSession.id },
          data: { expectedClosingCash },
        });

        return { error: false, message: "Cash movement recorded." };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Cash changed during this movement. Please try again.",
      };
    }
    throw error;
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

  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid cash count.",
    };
  }

  let result: FormActionState;
  try {
    result = await prisma.$transaction(
      async (tx) => {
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
          return { error: true, message: "This cash session is already closed." };
        }

        return { error: false, message: "Cash session closed." };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (isSerializationConflict(error)) {
      return {
        error: true,
        message: "Cash changed during closing. Refresh and try again.",
      };
    }
    throw error;
  }

  if (!result.error) revalidatePath("/cash");
  return result;
}
