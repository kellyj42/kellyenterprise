import { z } from "zod";
import { idSchema } from "./common";
import { paymentMethodSchema } from "./payment";

const quantitySchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/, "Enter a valid quantity")
  .refine((value) => Number(value) > 0, "Quantity must be greater than 0");

const amountSchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/, "Enter a valid cash amount")
  .refine((value) => Number(value) > 0, "Cash received must be greater than 0");

export const saleCheckoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: idSchema,
        quantity: quantitySchema,
      })
    )
    .min(1, "Add at least one product to the sale")
    .max(50, "A sale cannot contain more than 50 product lines"),
  amountReceived: amountSchema,
  paymentMethod: paymentMethodSchema,
});

export const saleReversalSchema = z.object({
  saleId: idSchema,
  reason: z.string().trim().min(3).max(250),
});

export type SaleCheckoutInput = z.infer<typeof saleCheckoutSchema>;
