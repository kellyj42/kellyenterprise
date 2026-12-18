import { z } from "zod";
import { idSchema } from "./common";
import { paymentMethodSchema } from "./payment";

export const expenseSchema = z.object({
  expenseCategoryId: idSchema,
  description: z.string().trim().min(3, "Description is required").max(250),
  amount: z
    .string()
    .trim()
    .regex(/^(?:0|[1-9]\d{0,9})$/, "Enter a whole UGX amount")
    .refine((value) => Number(value) > 0, "Expense must be greater than UGX 0"),
  paymentMethod: paymentMethodSchema,
  referenceNote: z.string().trim().max(250).optional().or(z.literal("")),
});

export type ExpenseInput = z.infer<typeof expenseSchema>;
