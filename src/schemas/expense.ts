import { z } from "zod";
import { idSchema } from "./common";

export const expenseSchema = z.object({
  expenseCategoryId: idSchema,
  description: z.string().trim().min(3, "Description is required").max(250),
  amount: z
    .string()
    .trim()
    .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/, "Enter a valid expense amount")
    .refine((value) => Number(value) > 0, "Expense must be greater than UGX 0"),
  referenceNote: z.string().trim().max(250).optional().or(z.literal("")),
});

export type ExpenseInput = z.infer<typeof expenseSchema>;
