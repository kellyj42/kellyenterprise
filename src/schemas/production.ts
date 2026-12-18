import { z } from "zod";
import { idSchema } from "./common";

const quantitySchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/, "Enter a valid quantity")
  .refine((value) => Number(value) > 0, "Quantity must be greater than 0");

export const recipeSchema = z
  .object({
    productId: idSchema,
    name: z.string().trim().min(2, "Recipe name is required").max(100),
    yieldQty: quantitySchema,
    items: z
      .array(
        z.object({
          inventoryItemId: idSchema,
          unitId: idSchema,
          quantity: quantitySchema,
        })
      )
      .min(1, "Add at least one raw material to the recipe")
      .max(50, "A recipe cannot contain more than 50 ingredients"),
    notes: z.string().trim().max(250).optional().or(z.literal("")),
  })
  .superRefine((recipe, context) => {
    const ids = recipe.items.map((item) => item.inventoryItemId);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: "custom",
        message: "Each raw material can only appear once in a recipe",
        path: ["items"],
      });
    }
  });

export const productionBatchSchema = z.object({
  recipeId: idSchema,
  productionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid production date"),
  plannedQty: quantitySchema,
  actualQty: quantitySchema,
  wastageQty: z.string().trim().regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/, "Enter valid output wastage"),
  consumptions: z
    .array(
      z.object({
        inventoryItemId: idSchema,
        quantity: z
          .string()
          .trim()
          .regex(
            /^(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/,
            "Enter a valid actual ingredient quantity"
          ),
      })
    )
    .min(1, "Enter the actual quantity used for each recipe ingredient")
    .max(50, "A production batch cannot contain more than 50 ingredients")
    .superRefine((items, context) => {
      const ids = items.map((item) => item.inventoryItemId);
      if (new Set(ids).size !== ids.length) {
        context.addIssue({
          code: "custom",
          message: "Each recipe ingredient can only be recorded once",
        });
      }
    }),
  notes: z.string().trim().max(250).optional().or(z.literal("")),
});

export type RecipeInput = z.infer<typeof recipeSchema>;
export type ProductionBatchInput = z.infer<typeof productionBatchSchema>;
