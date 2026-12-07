"use client";

import { useActionState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createCategory,
  createProduct,
  setProductActive,
} from "../../../app/(app)/products/actions";
import { initialFormActionState } from "@/lib/form-action-state";

interface ProductCatalogProps {
  categories: Array<{ id: string; name: string }>;
  products: Array<{
    id: string;
    sku: string;
    name: string;
    size: string | null;
    sellingPrice: string;
    isActive: boolean;
    categoryName: string | null;
  }>;
}

function ActionMessage({
  error,
  message,
}: {
  error: boolean;
  message: string;
}) {
  if (!message) return null;

  return (
    <p
      role={error ? "alert" : "status"}
      className={`mt-3 text-sm ${error ? "text-red-600" : "text-emerald-700"}`}
    >
      {message}
    </p>
  );
}

export function ProductCatalog({ categories, products }: ProductCatalogProps) {
  const [productState, productAction, productPending] = useActionState(
    createProduct,
    initialFormActionState
  );
  const [categoryState, categoryAction, categoryPending] = useActionState(
    createCategory,
    initialFormActionState
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card>
          <CardHeader
            title="Add product"
            description="Create an item for sale in the product catalog."
          />
          <form action={productAction} className="grid gap-4 sm:grid-cols-2">
            <Input
              id="sku"
              name="sku"
              label="SKU"
              required
              minLength={2}
              maxLength={30}
              placeholder="POP-SM"
            />
            <Input
              id="name"
              name="name"
              label="Product name"
              required
              minLength={2}
              maxLength={100}
              placeholder="Small Popcorn"
            />
            <Input
              id="size"
              name="size"
              label="Size (optional)"
              maxLength={40}
              placeholder="Small"
            />
            <Input
              id="sellingPrice"
              name="sellingPrice"
              label="Selling price (UGX)"
              type="number"
              min="1"
              step="0.01"
              required
              placeholder="500"
            />
            <div className="sm:col-span-2">
              <label
                htmlFor="categoryId"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Category (optional)
              </label>
              <select
                id="categoryId"
                name="categoryId"
                defaultValue=""
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
              >
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={productPending}>
                {productPending ? "Adding product..." : "Add product"}
              </Button>
              <ActionMessage
                error={productState.error}
                message={productState.message}
              />
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Add category"
            description="Group related products together."
          />
          <form action={categoryAction} className="space-y-4">
            <Input
              id="categoryName"
              name="name"
              label="Category name"
              required
              minLength={2}
              maxLength={60}
              placeholder="Popcorn"
            />
            <div>
              <label
                htmlFor="categoryDescription"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Description (optional)
              </label>
              <textarea
                id="categoryDescription"
                name="description"
                maxLength={250}
                rows={3}
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <Button type="submit" disabled={categoryPending}>
              {categoryPending ? "Adding category..." : "Add category"}
            </Button>
            <ActionMessage
              error={categoryState.error}
              message={categoryState.message}
            />
          </form>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Product catalog"
          description={`${products.length} product${products.length === 1 ? "" : "s"}`}
        />
        {products.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No products yet. Add your first product above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">SKU</th>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 text-right font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((product) => (
                  <tr key={product.id}>
                    <td className="px-4 py-3 text-sm font-medium text-gray-700">
                      {product.sku}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      <span className="font-semibold">{product.name}</span>
                      {product.size && (
                        <span className="ml-2 text-gray-500">{product.size}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {product.categoryName ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-900">
                      {new Intl.NumberFormat("en-UG", {
                        style: "currency",
                        currency: "UGX",
                        maximumFractionDigits: 0,
                      }).format(Number(product.sellingPrice))}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={product.isActive ? "success" : "neutral"}>
                        {product.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={setProductActive}>
                        <input type="hidden" name="id" value={product.id} />
                        <input
                          type="hidden"
                          name="isActive"
                          value={String(!product.isActive)}
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant={product.isActive ? "outline" : "secondary"}
                        >
                          {product.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
