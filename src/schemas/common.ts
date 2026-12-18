import { z } from "zod";

export const ugxAmountSchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((num) => Number.isFinite(num) && num >= 0, {
    message: "Amount must be a valid non-negative UGX value",
  });

export const positiveUgxSchema = ugxAmountSchema.refine((num) => num > 0, {
  message: "Amount must be greater than UGX 0",
});

export const decimalQuantitySchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((num) => Number.isFinite(num) && num > 0, {
    message: "Quantity must be greater than 0",
  });

export const nonNegativeQuantitySchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((num) => Number.isFinite(num) && num >= 0, {
    message: "Quantity cannot be negative",
  });

export const idSchema = z.string().min(1, "ID is required");

export const requestKeySchema = z.string().uuid();
