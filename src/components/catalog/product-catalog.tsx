"use client";

import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createCategory,
  createProduct,
  linkProductInventory,
  setProductActive,
  updateProduct,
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
    categoryId: string | null;
    categoryName: string | null;
    hasFinishedGoods: boolean;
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
  const [showInactive, setShowInactive] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<ProductCatalogProps["products"][number] | null>(null);
  const [productState, productAction, productPending] = useActionState(
    createProduct,
    initialFormActionState
  );
  const [updateState, updateAction, updatePending] = useActionState(
    async (
      previousState: typeof initialFormActionState,
      formData: FormData
    ) => {
      const result = await updateProduct(previousState, formData);
      if (!result.error) setEditingProduct(null);
      return result;
    },
    initialFormActionState
  );
  const [categoryState, categoryAction, categoryPending] = useActionState(
    createCategory,
    initialFormActionState
  );
  const [linkState, linkAction, linkPending] = useActionState(linkProductInventory, initialFormActionState);
  const visibleProducts = products.filter(
    (product) => product.isActive !== showInactive
  );
  const activeCount = products.filter((product) => product.isActive).length;
  const inactiveCount = products.length - activeCount;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card>
          <details>
            <summary className="mb-4 cursor-pointer list-inside text-base font-bold text-gray-900">
              Add product
              <span className="mt-0.5 block pl-5 text-xs font-normal text-gray-500">
                Create an item for sale in the product catalog.
              </span>
            </summary>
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
          </details>
        </Card>

        <Card>
          <details>
            <summary className="mb-4 cursor-pointer list-inside text-base font-bold text-gray-900">
              Add category
              <span className="mt-0.5 block pl-5 text-xs font-normal text-gray-500">
                Group related products together.
              </span>
            </summary>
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
          </details>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Product catalog"
          description={`${visibleProducts.length} ${showInactive ? "deactivated" : "active"} product${visibleProducts.length === 1 ? "" : "s"}`}
          action={
            <div
              aria-label="Filter products by status"
              className="inline-flex rounded-xl bg-gray-100 p-1"
            >
              <button
                type="button"
                aria-pressed={!showInactive}
                onClick={() => setShowInactive(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  showInactive
                    ? "text-gray-600 hover:text-gray-900"
                    : "bg-white text-gray-900 shadow-sm"
                }`}
              >
                Active ({activeCount})
              </button>
              <button
                type="button"
                aria-pressed={showInactive}
                onClick={() => setShowInactive(true)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  showInactive
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Deactivated ({inactiveCount})
              </button>
            </div>
          }
        />
        {editingProduct && (
          <details key={editingProduct.id} open className="mb-5">
            <summary className="cursor-pointer list-inside rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-sm font-bold text-gray-900">
              Edit {editingProduct.name}
            </summary>
            <form
              action={updateAction}
              className="grid gap-4 rounded-b-xl border border-t-0 border-amber-200 bg-amber-50/50 p-4 sm:grid-cols-2"
            >
              <input type="hidden" name="id" value={editingProduct.id} />
              <div className="sm:col-span-2">
                <p className="mt-1 text-xs text-gray-600">
                  Price changes apply to future sales; completed sale records
                  keep their original prices.
                </p>
              </div>
              <Input
                id="editProductSku"
                name="sku"
                label="SKU"
                required
                minLength={2}
                maxLength={30}
                defaultValue={editingProduct.sku}
              />
              <Input
                id="editProductName"
                name="name"
                label="Product name"
                required
                minLength={2}
                maxLength={100}
                defaultValue={editingProduct.name}
              />
              <Input
                id="editProductSize"
                name="size"
                label="Size (optional)"
                maxLength={40}
                defaultValue={editingProduct.size ?? ""}
              />
              <Input
                id="editProductPrice"
                name="sellingPrice"
                label="Selling price (UGX)"
                type="number"
                min="1"
                step="0.01"
                required
                defaultValue={editingProduct.sellingPrice}
              />
              <div className="sm:col-span-2">
                <label
                  htmlFor="editProductCategory"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Category (optional)
                </label>
                <select
                  id="editProductCategory"
                  name="categoryId"
                  defaultValue={editingProduct.categoryId ?? ""}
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
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" disabled={updatePending}>
                  {updatePending ? "Saving..." : "Save product"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingProduct(null)}
                >
                  Cancel
                </Button>
                <ActionMessage
                  error={updateState.error}
                  message={updateState.message}
                />
              </div>
            </form>
          </details>
        )}
        {visibleProducts.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            {showInactive
              ? "No deactivated products."
              : "No active products yet. Add your first product above."}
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
                {visibleProducts.map((product) => (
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
                      {!product.hasFinishedGoods && (
                        <form action={linkAction} className="mt-2">
                          <input type="hidden" name="productId" value={product.id} />
                          <Button type="submit" size="sm" variant="outline" disabled={linkPending}>Link finished-goods stock</Button>
                          <ActionMessage error={linkState.error} message={linkState.message} />
                        </form>
                      )}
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
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingProduct(product)}
                        >
                          Edit
                        </Button>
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
                      </div>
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
