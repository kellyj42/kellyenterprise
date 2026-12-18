"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import {
  categorySchema,
  productSchema,
  updateProductSchema,
  idSchema,
} from "@/schemas";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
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

export async function createCategory(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();

  const parsed = categorySchema.safeParse({
    name: getText(formData, "name"),
    description: getText(formData, "description"),
    isActive: true,
  });

  if (!parsed.success) {
    return { error: true, message: parsed.error.issues[0]?.message ?? "Invalid category." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const category = await tx.category.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        isActive: true,
      },
      select: { id: true },
    });
      await writeAuditLog(tx, { userId: session.userId, action: "CATEGORY_CREATED", entityType: "Category", entityId: category.id, details: { name: parsed.data.name } });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: true, message: "A category with this name already exists." };
    }
    throw error;
  }

  revalidatePath("/products");
  return { error: false, message: "Category added." };
}

export async function createProduct(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();

  const parsed = productSchema.safeParse({
    sku: getText(formData, "sku"),
    name: getText(formData, "name"),
    size: getText(formData, "size"),
    categoryId: getText(formData, "categoryId") || null,
    sellingPrice: getText(formData, "sellingPrice"),
    isActive: true,
  });

  if (!parsed.success) {
    return { error: true, message: parsed.error.issues[0]?.message ?? "Invalid product." };
  }

  if (parsed.data.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: parsed.data.categoryId, isActive: true },
      select: { id: true },
    });
    if (!category) {
      return { error: true, message: "Choose an active product category." };
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      const unit = await tx.unitOfMeasure.findUnique({ where: { symbol: "pcs" }, select: { id: true } });
      if (!unit) throw new Error("Piece unit (pcs) is missing; run the reference data seed first.");
      const product = await tx.product.create({
      data: {
        sku: parsed.data.sku,
        name: parsed.data.name,
        size: parsed.data.size || null,
        categoryId: parsed.data.categoryId || null,
        sellingPrice: parsed.data.sellingPrice,
        isActive: true,
        inventoryItem: {
          create: {
            sku: `FG-${parsed.data.sku}`,
            name: [parsed.data.name, parsed.data.size].filter(Boolean).join(" "),
            type: "FINISHED_GOOD",
            unitId: unit.id,
            currentStock: 0,
          },
        },
      },
        select: { id: true },
      });
      await writeAuditLog(tx, { userId: session.userId, action: "PRODUCT_CREATED", entityType: "Product", entityId: product.id, details: { sku: parsed.data.sku, name: parsed.data.name, sellingPrice: parsed.data.sellingPrice } });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: true, message: "A product with this SKU already exists." };
    }
    throw error;
  }

  revalidatePath("/products");
  return { error: false, message: "Product added." };
}

export async function linkProductInventory(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  const parsed = idSchema.safeParse(getText(formData, "productId"));
  if (!parsed.success) return { error: true, message: "Choose a valid product." };
  try {
    await prisma.$transaction(async (tx) => {
      const [product, unit] = await Promise.all([
        tx.product.findUnique({ where: { id: parsed.data }, select: { id: true, sku: true, name: true, size: true, inventoryItem: { select: { id: true } } } }),
        tx.unitOfMeasure.findUnique({ where: { symbol: "pcs" }, select: { id: true } }),
      ]);
      if (!product) throw new Error("Product not found.");
      if (product.inventoryItem) return;
      if (!unit) throw new Error("Piece unit (pcs) is missing; run the reference data seed first.");
      const inventoryItem = await tx.inventoryItem.create({ data: { sku: `FG-${product.sku}`, name: [product.name, product.size].filter(Boolean).join(" "), type: "FINISHED_GOOD", unitId: unit.id, productId: product.id }, select: { id: true } });
      await writeAuditLog(tx, { userId: session.userId, action: "PRODUCT_INVENTORY_LINKED", entityType: "InventoryItem", entityId: inventoryItem.id, details: { productId: product.id } });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: true, message: "The finished-goods SKU is already assigned. Review inventory before linking." };
    throw error;
  }
  revalidatePath("/products");
  revalidatePath("/production");
  revalidatePath("/pos");
  return { error: false, message: "Finished-goods stock item linked." };
}

export async function updateProduct(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();

  const parsed = updateProductSchema.safeParse({
    id: getText(formData, "id"),
    sku: getText(formData, "sku"),
    name: getText(formData, "name"),
    size: getText(formData, "size"),
    categoryId: getText(formData, "categoryId") || null,
    sellingPrice: getText(formData, "sellingPrice"),
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Invalid product details.",
    };
  }

  if (parsed.data.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: parsed.data.categoryId, isActive: true },
      select: { id: true },
    });
    if (!category) {
      return { error: true, message: "Choose an active product category." };
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.update({
      where: { id: parsed.data.id },
      data: {
        sku: parsed.data.sku,
        name: parsed.data.name,
        size: parsed.data.size || null,
        categoryId: parsed.data.categoryId || null,
        sellingPrice: parsed.data.sellingPrice,
      },
      });
      await writeAuditLog(tx, { userId: session.userId, action: "PRODUCT_UPDATED", entityType: "Product", entityId: parsed.data.id, details: { sku: parsed.data.sku, name: parsed.data.name, sellingPrice: parsed.data.sellingPrice } });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: true, message: "A product with this SKU already exists." };
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return { error: true, message: "This product no longer exists. Refresh and try again." };
    }
    throw error;
  }

  revalidatePath("/products");
  revalidatePath("/pos");
  revalidatePath("/production");
  return { error: false, message: "Product updated." };
}

export async function setProductActive(formData: FormData): Promise<void> {
  const session = await requireSession();

  const id = idSchema.parse(getText(formData, "id"));
  const isActiveValue = getText(formData, "isActive");
  if (isActiveValue !== "true" && isActiveValue !== "false") {
    throw new Error("Invalid product status.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data: { isActive: isActiveValue === "true" } });
    await writeAuditLog(tx, { userId: session.userId, action: isActiveValue === "true" ? "PRODUCT_ACTIVATED" : "PRODUCT_DEACTIVATED", entityType: "Product", entityId: id });
  });

  revalidatePath("/products");
}
