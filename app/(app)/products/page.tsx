import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ProductCatalog } from "@/components/catalog/product-catalog";

export const instant = false;

export default function ProductsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Products
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your product catalog, categories, and selling prices.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading catalog...</p>}>
        <ProductCatalogData />
      </Suspense>
    </div>
  );
}

async function ProductCatalogData() {
  await connection();

  const [categories, products] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.product.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        sku: true,
        name: true,
        size: true,
        sellingPrice: true,
        isActive: true,
        categoryId: true,
        inventoryItem: { select: { type: true } },
        category: { select: { name: true } },
      },
    }),
  ]);

  return (
    <ProductCatalog
      categories={categories}
      products={products.map((product) => ({
        ...product,
        sellingPrice: product.sellingPrice.toString(),
        categoryName: product.category?.name ?? null,
        hasFinishedGoods: product.inventoryItem?.type === "FINISHED_GOOD",
      }))}
    />
  );
}
