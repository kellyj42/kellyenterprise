"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import { expenseSchema } from "@/schemas";
import { getSession } from "@/lib/auth";
import { recordExpenseInTransaction } from "@/lib/accounting/record-expense";
import { findIdempotencyReplay, isUniqueConstraintError } from "@/lib/accounting/idempotency";
import { prisma } from "@/lib/prisma";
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

export async function recordExpense(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = expenseSchema.safeParse({
    expenseCategoryId: getText(formData, "expenseCategoryId"),
    description: getText(formData, "description"),
    amount: getText(formData, "amount"),
    paymentMethod: getText(formData, "paymentMethod"),
    referenceNote: getText(formData, "referenceNote"),
  });
  const requestKey = requestKeySchema.safeParse(getText(formData, "requestKey"));
  if (!parsed.success || !requestKey.success) {
    return {
      error: true,
      message: !requestKey.success
        ? "Refresh the page before retrying this expense."
        : (!parsed.success ? parsed.error.issues[0]?.message : undefined) ?? "Invalid expense.",
    };
  }

  try {
    const expense = await prisma.$transaction(
      async (tx) =>
        recordExpenseInTransaction(tx, {
          ...parsed.data,
          amount: new Prisma.Decimal(parsed.data.amount),
          referenceNote: parsed.data.referenceNote || null,
          createdById: session.userId,
          requestKey: requestKey.data,
        }),
      { isolationLevel: "Serializable" }
    );

    revalidatePath("/expenses");
    revalidatePath("/cash");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return {
      error: false,
      message: expense.alreadyRecorded
        ? `Expense ${expense.expenseNumber} was already recorded.`
        : `Expense ${expense.expenseNumber} recorded.`,
    };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const replay = await findIdempotencyReplay(prisma, requestKey.data, "EXPENSE");
      if (replay) return { error: false, message: "Expense was already recorded." };
      throw error;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        error: true,
        message: "Cash changed while recording the expense. Please try again.",
      };
    }
    if (error instanceof Error && error.message.startsWith("Expense cannot")) {
      return { error: true, message: error.message };
    }
    if (error instanceof Error && (
      error.message.startsWith("Open a cash session") ||
      error.message.startsWith("Choose an active") ||
      error.message.startsWith("Payment method")
    )) {
      return { error: true, message: error.message };
    }
    throw error;
  }
}
