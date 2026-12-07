"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import { expenseSchema } from "@/schemas";
import { getSession } from "@/lib/auth";
import { recordExpenseInTransaction } from "@/lib/accounting/record-expense";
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

export async function recordExpense(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = expenseSchema.safeParse({
    expenseCategoryId: getText(formData, "expenseCategoryId"),
    description: getText(formData, "description"),
    amount: getText(formData, "amount"),
    referenceNote: getText(formData, "referenceNote"),
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid expense.",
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
        }),
      { isolationLevel: "Serializable" }
    );

    revalidatePath("/expenses");
    revalidatePath("/cash");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return {
      error: false,
      message: `Expense ${expense.expenseNumber} recorded.`,
    };
  } catch (error) {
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
    if (
      error instanceof Error &&
      (error.message.startsWith("Open a cash session") ||
        error.message.startsWith("Choose an active"))
    ) {
      return { error: true, message: error.message };
    }
    throw error;
  }
}
