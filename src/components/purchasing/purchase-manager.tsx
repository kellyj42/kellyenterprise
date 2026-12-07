"use client";

import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createSupplier,
  recordPurchasePayment,
  recordPurchase,
} from "../../../app/(app)/purchases/actions";
import { formatUGX } from "@/lib/currency";
import { initialFormActionState } from "@/lib/form-action-state";

interface InventoryOption {
  id: string;
  name: string;
  sku: string;
  currentStock: string;
  averageUnitCost: string;
  unit: { symbol: string };
}

interface PurchaseLine {
  inventoryItemId: string;
  quantity: string;
  unitCost: string;
}

interface PurchaseManagerProps {
  inventory: InventoryOption[];
  suppliers: Array<{
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  }>;
  hasOpenSession: boolean;
  purchases: Array<{
    id: string;
    purchaseNumber: string;
    purchaseDate: string;
    totalAmount: string;
    amountPaid: string;
    paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
    itemCount: number;
    supplierName: string;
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

function PurchasePaymentForm({
  purchaseId,
  remaining,
  hasOpenSession,
}: {
  purchaseId: string;
  remaining: string;
  hasOpenSession: boolean;
}) {
  const [state, action, pending] = useActionState(
    recordPurchasePayment,
    initialFormActionState
  );

  return (
    <form action={action} className="flex min-w-44 flex-col items-end gap-2">
      <input type="hidden" name="purchaseId" value={purchaseId} />
      <Input
        id={`payment-${purchaseId}`}
        name="amount"
        aria-label="Supplier payment amount"
        type="number"
        min="0.01"
        max={remaining}
        step="0.01"
        defaultValue={remaining}
        required
      />
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={!hasOpenSession || pending}
      >
        {pending ? "Paying..." : "Record payment"}
      </Button>
      <ActionMessage error={state.error} message={state.message} />
    </form>
  );
}

export function PurchaseManager({
  inventory,
  suppliers,
  hasOpenSession,
  purchases,
}: PurchaseManagerProps) {
  const [supplierState, supplierAction, supplierPending] = useActionState(
    createSupplier,
    initialFormActionState
  );
  const [lines, setLines] = useState<PurchaseLine[]>([]);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [amountPaid, setAmountPaid] = useState("0");
  const [purchaseState, purchaseAction, purchasePending] = useActionState(
    async (previousState: typeof initialFormActionState, formData: FormData) => {
      const result = await recordPurchase(previousState, formData);
      if (!result.error) {
        setLines([]);
        setAmountPaid("0");
      }
      return result;
    },
    initialFormActionState
  );
  const inventoryById = new Map(
    inventory.map((item) => [item.id, item])
  );
  const total = lines.reduce(
    (sum, line) =>
      sum + Number(line.quantity || 0) * Number(line.unitCost || 0),
    0
  );

  function addLine() {
    if (
      !selectedItemId ||
      lines.some((line) => line.inventoryItemId === selectedItemId)
    ) {
      return;
    }

    const item = inventoryById.get(selectedItemId);
    if (!item) return;
    setLines((current) => [
      ...current,
      {
        inventoryItemId: item.id,
        quantity: "1",
        unitCost: item.averageUnitCost,
      },
    ]);
  }

  function updateLine(
    inventoryItemId: string,
    field: "quantity" | "unitCost",
    value: string
  ) {
    setLines((current) =>
      current.map((line) =>
        line.inventoryItemId === inventoryItemId
          ? { ...line, [field]: value }
          : line
      )
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card>
          <CardHeader
            title="Record a purchase"
            description="Received quantities and updated average costs are recorded in stock history."
          />
          {inventory.length === 0 ? (
            <p className="text-sm text-gray-500">
              Add an active inventory item before recording purchases.
            </p>
          ) : (
            <form action={purchaseAction} className="space-y-4">
              <input
                type="hidden"
                name="items"
                value={JSON.stringify(lines)}
              />
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <label
                    htmlFor="purchaseInventoryItem"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Inventory item
                  </label>
                  <select
                    id="purchaseInventoryItem"
                    value={selectedItemId}
                    onChange={(event) => setSelectedItemId(event.target.value)}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="">Select an item to add</option>
                    {inventory.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.sku})
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="self-end"
                  disabled={
                    !selectedItemId ||
                    lines.some(
                      (line) => line.inventoryItemId === selectedItemId
                    )
                  }
                  onClick={addLine}
                >
                  Add item
                </Button>
              </div>

              {lines.length === 0 ? (
                <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
                  Add one or more inventory items to this purchase.
                </p>
              ) : (
                <div className="space-y-3">
                  {lines.map((line) => {
                    const item = inventoryById.get(line.inventoryItemId);
                    if (!item) return null;
                    return (
                      <div
                        key={item.id}
                        className="grid gap-3 rounded-xl border border-gray-200 p-4 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_auto]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {item.sku} · On hand: {item.currentStock}{" "}
                            {item.unit.symbol}
                          </p>
                        </div>
                        <Input
                          id={`purchase-quantity-${item.id}`}
                          aria-label={`Purchase quantity for ${item.name}`}
                          type="number"
                          min="0.0001"
                          step="0.0001"
                          value={line.quantity}
                          onChange={(event) =>
                            updateLine(
                              item.id,
                              "quantity",
                              event.target.value
                            )
                          }
                        />
                        <Input
                          id={`purchase-cost-${item.id}`}
                          aria-label={`Unit cost for ${item.name}`}
                          type="number"
                          min="0.0001"
                          step="0.0001"
                          value={line.unitCost}
                          onChange={(event) =>
                            updateLine(
                              item.id,
                              "unitCost",
                              event.target.value
                            )
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setLines((current) =>
                              current.filter(
                                (currentLine) =>
                                  currentLine.inventoryItemId !== item.id
                              )
                            )
                          }
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                          aria-label={`Remove ${item.name}`}
                        >
                          Remove
                        </button>
                        <p className="text-right text-xs text-gray-500 sm:col-span-4">
                          Line total:{" "}
                          {formatUGX(
                            Number(line.quantity || 0) *
                              Number(line.unitCost || 0)
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="purchaseSupplier"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Supplier (optional)
                  </label>
                  <select
                    id="purchaseSupplier"
                    name="supplierId"
                    defaultValue=""
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="">No supplier selected</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </div>
                <Input
                  id="purchaseAmountPaid"
                  name="amountPaid"
                  label="Amount paid now (UGX)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountPaid}
                  onChange={(event) => setAmountPaid(event.target.value)}
                  required
                />
              </div>
              {!hasOpenSession && (
                <p className="text-xs text-amber-800">
                  No cash session is open. Purchases can be recorded unpaid;
                  open a cash session to record a payment.
                </p>
              )}
              <div>
                <label
                  htmlFor="purchaseNotes"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="purchaseNotes"
                  name="notes"
                  maxLength={250}
                  rows={2}
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between border-t border-gray-100 pt-4">
                <span className="text-sm font-semibold text-gray-700">
                  Purchase total
                </span>
                <span className="text-lg font-bold text-gray-900">
                  {formatUGX(total)}
                </span>
              </div>
              <Button
                type="submit"
                disabled={purchasePending || lines.length === 0}
              >
                {purchasePending ? "Recording purchase..." : "Record purchase"}
              </Button>
              <ActionMessage
                error={purchaseState.error}
                message={purchaseState.message}
              />
            </form>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Add supplier"
            description="Save supplier contact details for future purchases."
          />
          <form action={supplierAction} className="space-y-4">
            <Input
              id="supplierName"
              name="name"
              label="Supplier name"
              required
              minLength={2}
              maxLength={100}
            />
            <Input
              id="supplierPhone"
              name="phone"
              label="Phone (optional)"
              maxLength={40}
            />
            <Input
              id="supplierEmail"
              name="email"
              label="Email (optional)"
              type="email"
              maxLength={254}
            />
            <Input
              id="supplierAddress"
              name="address"
              label="Address (optional)"
              maxLength={250}
            />
            <Button type="submit" disabled={supplierPending}>
              {supplierPending ? "Adding supplier..." : "Add supplier"}
            </Button>
            <ActionMessage
              error={supplierState.error}
              message={supplierState.message}
            />
            <div className="border-t border-gray-100 pt-3">
              <p className="text-xs font-semibold text-gray-700">
                {suppliers.length} active supplier
                {suppliers.length === 1 ? "" : "s"}
              </p>
              {suppliers.length > 0 && (
                <p className="mt-1 text-xs text-gray-500">
                  {suppliers
                    .slice(0, 4)
                    .map((supplier) => supplier.name)
                    .join(", ")}
                </p>
              )}
            </div>
          </form>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Recent purchases"
          description="Latest received inventory and payment status"
        />
        {purchases.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            No purchases recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Purchase</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <th className="px-4 py-3 text-right font-semibold">Items</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 text-right font-semibold">Paid</th>
                  <th className="px-4 py-3 text-right font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-900">
                      {purchase.purchaseNumber}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {purchase.purchaseDate}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {purchase.supplierName}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-600">
                      {purchase.itemCount}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-800">
                      {formatUGX(purchase.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-800">
                      {formatUGX(purchase.amountPaid)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge
                        tone={
                          purchase.paymentStatus === "PAID"
                            ? "success"
                            : purchase.paymentStatus === "PARTIAL"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {purchase.paymentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {purchase.paymentStatus === "PAID" ? (
                        <span className="text-xs text-gray-500">Settled</span>
                      ) : (
                        <PurchasePaymentForm
                          purchaseId={purchase.id}
                          remaining={(
                            Number(purchase.totalAmount) -
                            Number(purchase.amountPaid)
                          ).toFixed(2)}
                          hasOpenSession={hasOpenSession}
                        />
                      )}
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
