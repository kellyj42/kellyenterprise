import { z } from "zod";
import { idSchema, positiveUgxSchema } from "./common";

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters").max(60),
  description: z.string().trim().max(250).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const productSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, "SKU is required")
    .max(30)
    .transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2, "Product name is required").max(100),
  size: z.string().trim().max(40).optional().or(z.literal("")),
  categoryId: idSchema.nullable().optional(),
  sellingPrice: positiveUgxSchema,
  isActive: z.boolean().default(true),
});

export const updateProductSchema = productSchema
  .omit({ isActive: true })
  .extend({ id: idSchema });

export type CategoryInput = z.infer<typeof categorySchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;