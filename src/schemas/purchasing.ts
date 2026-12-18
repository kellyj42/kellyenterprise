import { z } from "zod";
import { idSchema } from "./common";
import { paymentMethodSchema } from "./payment";

const quantitySchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/, "Enter a valid quantity")
  .refine((value) => Number(value) > 0, "Quantity must be greater than 0");

const costSchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/, "Enter a valid unit cost")
  .refine((value) => Number(value) > 0, "Unit cost must be greater than 0");

const amountPaidSchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/, "Enter a valid paid amount");

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required").max(100),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(254)
    .optional()
    .or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
});

export const updateSupplierSchema = supplierSchema.extend({ id: idSchema });

export const purchaseSchema = z
  .object({
    supplierId: idSchema.optional().or(z.literal("")),
    notes: z.string().trim().max(250).optional().or(z.literal("")),
    amountPaid: amountPaidSchema,
    paymentMethod: paymentMethodSchema.optional().or(z.literal("")),
    items: z
      .array(
        z.object({
          inventoryItemId: idSchema,
          unitId: idSchema,
          quantity: quantitySchema,
          unitCost: costSchema,
        })
      )
      .min(1, "Add at least one item to the purchase")
      .max(50, "A purchase cannot contain more than 50 item lines"),
  })
  .superRefine((purchase, context) => {
    const ids = purchase.items.map((item) => item.inventoryItemId);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: "custom",
        message: "Each inventory item can only appear once per purchase",
        path: ["items"],
      });
    }
  });

export const purchasePaymentSchema = z.object({
  purchaseId: idSchema,
  paymentMethod: paymentMethodSchema,
  amount: z
    .string()
    .trim()
    .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/, "Enter a valid payment amount")
    .refine((value) => Number(value) > 0, "Payment must be greater than 0"),
});

export type SupplierInput = z.infer<typeof supplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
export type PurchaseInput = z.infer<typeof purchaseSchema>;
