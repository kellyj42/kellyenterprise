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
  await requireSession();

  const parsed = categorySchema.safeParse({
    name: getText(formData, "name"),
    description: getText(formData, "description"),
    isActive: true,
  });

  if (!parsed.success) {
    return { error: true, message: parsed.error.issues[0]?.message ?? "Invalid category." };
  }

  try {
    await prisma.category.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        isActive: true,
      },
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
  await requireSession();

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
    await prisma.product.create({
      data: {
        sku: parsed.data.sku,
        name: parsed.data.name,
        size: parsed.data.size || null,
        categoryId: parsed.data.categoryId || null,
        sellingPrice: parsed.data.sellingPrice,
        isActive: true,
      },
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

export async function updateProduct(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  await requireSession();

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
    await prisma.product.update({
      where: { id: parsed.data.id },
      data: {
        sku: parsed.data.sku,
        name: parsed.data.name,
        size: parsed.data.size || null,
        categoryId: parsed.data.categoryId || null,
        sellingPrice: parsed.data.sellingPrice,
      },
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
  await requireSession();

  const id = idSchema.parse(getText(formData, "id"));
  const isActiveValue = getText(formData, "isActive");
  if (isActiveValue !== "true" && isActiveValue !== "false") {
    throw new Error("Invalid product status.");
  }

  await prisma.product.update({
    where: { id },
    data: { isActive: isActiveValue === "true" },
  });

  revalidatePath("/products");
}
