import { z } from "zod";
import { idSchema, nonNegativeQuantitySchema, decimalQuantitySchema } from "./common";

export const inventoryItemSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(2, "SKU is required")
      .max(30)
      .transform((s) => s.toUpperCase()),
    name: z.string().trim().min(2, "Item name is required").max(100),
    type: z.enum(["RAW_MATERIAL", "FINISHED_GOOD"]),
    unitId: idSchema,
    productId: idSchema.optional().nullable(),
    reorderLevel: nonNegativeQuantitySchema.default(0),
    isActive: z.boolean().default(true),
  })
  .superRefine((item, context) => {
    if (item.type === "FINISHED_GOOD" && !item.productId) {
      context.addIssue({
        code: "custom",
        message: "Finished goods must be linked to a product",
        path: ["productId"],
      });
    }

    if (item.type === "RAW_MATERIAL" && item.productId) {
      context.addIssue({
        code: "custom",
        message: "Raw materials cannot be linked to a finished product",
        path: ["productId"],
      });
    }
  });

export const stockAdjustmentSchema = z.object({
  inventoryItemId: idSchema,
  direction: z.enum(["IN", "OUT"]),
  quantity: decimalQuantitySchema,
  reason: z.string().trim().min(3, "Reason is required for audit trail").max(250),
});

export const stocktakeSchema = z.object({
  inventoryItemId: idSchema,
  countedQty: z
    .string()
    .trim()
    .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/, "Enter a valid counted quantity"),
  reason: z.string().trim().min(3, "Reason is required for audit trail").max(250),
});

export type InventoryItemInput = z.infer<typeof inventoryItemSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
export type StocktakeInput = z.infer<typeof stocktakeSchema>;