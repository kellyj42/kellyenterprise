"use client";

import { useActionState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  adjustStock,
  createInventoryItem,
  setInventoryItemActive,
} from "../../../app/(app)/inventory/actions";
import { initialFormActionState } from "@/lib/form-action-state";

interface InventoryManagerProps {
  units: Array<{ id: string; name: string; symbol: string }>;
  products: Array<{ id: string; name: string; size: string | null }>;
  items: Array<{
    id: string;
    sku: string;
    name: string;
    type: "RAW_MATERIAL" | "FINISHED_GOOD";
    currentStock: string;
    reorderLevel: string;
    isActive: boolean;
    unit: { symbol: string };
    productName: string | null;
  }>;
  movements: Array<{
    id: string;
    type: string;
    quantityChange: string;
    balanceAfter: string;
    notes: string | null;
    createdAt: string;
    itemName: string;
    itemSku: string;
    unit: string;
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

function formatQuantity(value: string) {
  return new Intl.NumberFormat("en-UG", {
    maximumFractionDigits: 4,
  }).format(Number(value));
}

function formatMovementType(type: string) {
  return type
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

export function InventoryManager({
  units,
  products,
  items,
  movements,
}: InventoryManagerProps) {
  const [itemState, itemAction, itemPending] = useActionState(
    createInventoryItem,
    initialFormActionState
  );
  const [adjustmentState, adjustmentAction, adjustmentPending] = useActionState(
    adjustStock,
    initialFormActionState
  );

  const activeItems = items.filter((item) => item.isActive);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Add inventory item"
            description="New items start with zero stock. Record an adjustment below to set the opening count."
          />
          {units.length === 0 ? (
            <p className="text-sm text-amber-700">
              No units of measure are configured. Run the database seed to add
              the default units before creating inventory items.
            </p>
          ) : (
            <form action={itemAction} className="grid gap-4 sm:grid-cols-2">
              <Input
                id="inventorySku"
                name="sku"
                label="SKU"
                required
                minLength={2}
                maxLength={30}
                placeholder="RAW-KERNEL"
              />
              <Input
                id="inventoryName"
                name="name"
                label="Item name"
                required
                minLength={2}
                maxLength={100}
                placeholder="Popcorn kernels"
              />
              <div>
                <label
                  htmlFor="inventoryType"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Item type
                </label>
                <select
                  id="inventoryType"
                  name="type"
                  defaultValue="RAW_MATERIAL"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                >
                  <option value="RAW_MATERIAL">Raw material</option>
                  <option value="FINISHED_GOOD">Finished good</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="unitId"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Unit of measure
                </label>
                <select
                  id="unitId"
                  name="unitId"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                >
                  <option value="" disabled>
                    Select a unit
                  </option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} ({unit.symbol})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="productId"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Linked product (required for finished goods)
                </label>
                <select
                  id="productId"
                  name="productId"
                  defaultValue=""
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                >
                  <option value="">No linked product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {[product.name, product.size].filter(Boolean).join(" ")}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                id="reorderLevel"
                name="reorderLevel"
                label="Low-stock threshold"
                type="number"
                min="0"
                step="0.0001"
                defaultValue="0"
                required
              />
              <div className="sm:col-span-2">
                <Button type="submit" disabled={itemPending}>
                  {itemPending ? "Adding item..." : "Add inventory item"}
                </Button>
                <ActionMessage
                  error={itemState.error}
                  message={itemState.message}
                />
              </div>
            </form>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Adjust stock"
            description="Every change records a reason and an audit movement."
          />
          {activeItems.length === 0 ? (
            <p className="text-sm text-gray-500">
              Add an active inventory item before recording a stock adjustment.
            </p>
          ) : (
            <form action={adjustmentAction} className="space-y-4">
              <div>
                <label
                  htmlFor="adjustInventoryItemId"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Inventory item
                </label>
                <select
                  id="adjustInventoryItemId"
                  name="inventoryItemId"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                >
                  <option value="" disabled>
                    Select an item
                  </option>
                  {activeItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.sku}) — {formatQuantity(item.currentStock)} {item.unit.symbol}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="direction"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Adjustment
                  </label>
                  <select
                    id="direction"
                    name="direction"
                    defaultValue="IN"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="IN">Stock in</option>
                    <option value="OUT">Stock out</option>
                  </select>
                </div>
                <Input
                  id="adjustmentQuantity"
                  name="quantity"
                  label="Quantity"
                  type="number"
                  min="0.0001"
                  step="0.0001"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="adjustmentReason"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Reason
                </label>
                <textarea
                  id="adjustmentReason"
                  name="reason"
                  required
                  minLength={3}
                  maxLength={250}
                  rows={3}
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                  placeholder="Explain why the stock count changed"
                />
              </div>
              <Button type="submit" disabled={adjustmentPending}>
                {adjustmentPending ? "Recording adjustment..." : "Record adjustment"}
              </Button>
              <ActionMessage
                error={adjustmentState.error}
                message={adjustmentState.message}
              />
            </form>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Inventory items"
          description={`${items.length} item${items.length === 1 ? "" : "s"}`}
        />
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No inventory items yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">SKU / Item</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 text-right font-semibold">On hand</th>
                  <th className="px-4 py-3 text-right font-semibold">Reorder at</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((item) => {
                  const lowStock =
                    item.isActive &&
                    Number(item.currentStock) <= Number(item.reorderLevel);
                  return (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <p className="text-sm font-semibold text-gray-900">
                          {item.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {item.sku}
                          {item.productName && ` · ${item.productName}`}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {item.type === "RAW_MATERIAL" ? "Raw material" : "Finished good"}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                        {formatQuantity(item.currentStock)} {item.unit.symbol}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-600">
                        {formatQuantity(item.reorderLevel)} {item.unit.symbol}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            !item.isActive
                              ? "neutral"
                              : lowStock
                                ? "warning"
                                : "success"
                          }
                        >
                          {!item.isActive
                            ? "Inactive"
                            : lowStock
                              ? "Low stock"
                              : "In stock"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <form action={setInventoryItemActive}>
                          <input type="hidden" name="id" value={item.id} />
                          <input
                            type="hidden"
                            name="isActive"
                            value={String(!item.isActive)}
                          />
                          <Button
                            type="submit"
                            size="sm"
                            variant={item.isActive ? "outline" : "secondary"}
                          >
                            {item.isActive ? "Deactivate" : "Activate"}
                          </Button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Recent stock movements"
          description="The latest recorded adjustments"
        />
        {movements.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            No stock movements recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 text-right font-semibold">Change</th>
                  <th className="px-4 py-3 text-right font-semibold">Balance</th>
                  <th className="px-4 py-3 font-semibold">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {movement.createdAt}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {movement.itemName}
                      <span className="ml-1 text-xs text-gray-500">
                        ({movement.itemSku})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {formatMovementType(movement.type)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-medium text-gray-900">
                      {Number(movement.quantityChange) > 0 ? "+" : ""}
                      {formatQuantity(movement.quantityChange)} {movement.unit}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-600">
                      {formatQuantity(movement.balanceAfter)} {movement.unit}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {movement.notes ?? "—"}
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
