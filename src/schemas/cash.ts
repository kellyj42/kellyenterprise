import { z } from "zod";
import { positiveUgxSchema, ugxAmountSchema } from "./common";

export const openCashSessionSchema = z.object({
  openingBalance: ugxAmountSchema,
  notes: z.string().trim().max(250).optional().or(z.literal("")),
});

export const cashMovementSchema = z
  .object({
    type: z.enum([
      "OWNER_CONTRIBUTION",
      "OWNER_WITHDRAWAL",
      "ADJUSTMENT",
    ]),
    direction: z.enum(["IN", "OUT"]),
    amount: positiveUgxSchema,
    description: z
      .string()
      .trim()
      .min(3, "Description is required for the cash audit trail")
      .max(250),
  })
  .superRefine((movement, context) => {
    if (
      (movement.type === "OWNER_CONTRIBUTION" && movement.direction !== "IN") ||
      (movement.type === "OWNER_WITHDRAWAL" && movement.direction !== "OUT")
    ) {
      context.addIssue({
        code: "custom",
        message: "Cash direction does not match the movement type",
        path: ["direction"],
      });
    }
  });

export const closeCashSessionSchema = z.object({
  actualCashCount: ugxAmountSchema,
  notes: z.string().trim().max(250).optional().or(z.literal("")),
});

export type OpenCashSessionInput = z.infer<typeof openCashSessionSchema>;
export type CashMovementInput = z.infer<typeof cashMovementSchema>;
export type CloseCashSessionInput = z.infer<typeof closeCashSessionSchema>;
