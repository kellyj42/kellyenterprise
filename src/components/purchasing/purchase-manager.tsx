"use client";

import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { SectionJump } from "@/components/ui/section-jump";
import { Input } from "@/components/ui/input";
import {
  createSupplier,
  recordPurchasePayment,
  recordPurchase,
  setSupplierActive,
  updateSupplier,
} from "../../../app/(app)/purchases/actions";
import { formatUGX } from "@/lib/currency";
import { initialFormActionState } from "@/lib/form-action-state";
import { getUnitConversionFactor } from "@/lib/units/conversion";
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/lib/settings/system-settings";

interface InventoryOption {
  id: string;
  name: string;
  sku: string;
  currentStock: string;
  averageUnitCost: string;
  unit: { id: string; symbol: string };
}

interface PurchaseLine {
  inventoryItemId: string;
  unitId: string;
  quantity: string;
  unitCost: string;
}

interface PurchaseManagerProps {
  requestKeys: { purchase: string; payments: Record<string, string> };
  inventory: InventoryOption[];
  units: Array<{ id: string; name: string; symbol: string }>;
  suppliers: Array<{
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    isActive: boolean;
  }>;
  hasOpenSession: boolean;
  enabledPaymentMethods: PaymentMethod[];
  purchases: Array<{
    id: string;
    purchaseNumber: string;
    purchaseDate: string;
    totalAmount: string;
    amountPaid: string;
    paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
    itemCount: number;
    supplierName: string;
    paymentMethods: PaymentMethod[];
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
  requestKey,
  remaining,
  hasOpenSession,
  enabledPaymentMethods,
}: {
  purchaseId: string;
  requestKey: string;
  remaining: string;
  hasOpenSession: boolean;
  enabledPaymentMethods: PaymentMethod[];
}) {
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod | "">(enabledPaymentMethods[0] ?? "");
  const [state, action, pending] = useActionState(
    recordPurchasePayment,
    initialFormActionState
  );
  const paymentMethod =
    selectedPaymentMethod !== "" &&
    enabledPaymentMethods.includes(selectedPaymentMethod)
      ? selectedPaymentMethod
      : enabledPaymentMethods[0] ?? "";

  return (
    <details className="min-w-44">
      <summary className="cursor-pointer list-inside text-right text-xs font-semibold text-gray-700">
        Record payment
      </summary>
      <form action={action} className="flex flex-col items-end gap-2 pt-2">
        <input type="hidden" name="purchaseId" value={purchaseId} />
        <input type="hidden" name="requestKey" value={requestKey} />
        <select
          name="paymentMethod"
          aria-label="Supplier payment method"
          value={paymentMethod}
          onChange={(event) => {
            const method = event.target.value;
            if (
              method === "CASH" ||
              method === "BANK_TRANSFER" ||
              method === "MTN_MOBILE_MONEY" ||
              method === "AIRTEL_MONEY"
            ) {
              setSelectedPaymentMethod(method);
            }
          }}
          required
          className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
        >
          {enabledPaymentMethods.length === 0 && (
            <option value="">No payment methods enabled</option>
          )}
          {enabledPaymentMethods.map((method) => (
            <option key={method} value={method}>
              {PAYMENT_METHOD_LABELS[method]}
            </option>
          ))}
        </select>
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
          disabled={
            pending ||
            !paymentMethod ||
            (paymentMethod === "CASH" && !hasOpenSession)
          }
        >
          {pending
            ? "Paying..."
            : `Pay by ${paymentMethod ? PAYMENT_METHOD_LABELS[paymentMethod] : "..."}`}
        </Button>
        {paymentMethod === "CASH" && !hasOpenSession && (
          <p className="text-right text-xs text-amber-800">
            Open a cash session to pay with cash.
          </p>
        )}
        <ActionMessage error={state.error} message={state.message} />
      </form>
    </details>
  );
}

export function PurchaseManager({
  requestKeys,
  inventory,
  units,
  suppliers,
  hasOpenSession,
  enabledPaymentMethods,
  purchases,
}: PurchaseManagerProps) {
  const [supplierState, supplierAction, supplierPending] = useActionState(
    createSupplier,
    initialFormActionState
  );
  const [showInactiveSuppliers, setShowInactiveSuppliers] = useState(false);
  const [editingSupplier, setEditingSupplier] =
    useState<PurchaseManagerProps["suppliers"][number] | null>(null);
  const [supplierUpdateState, supplierUpdateAction, supplierUpdatePending] =
    useActionState(
      async (
        previousState: typeof initialFormActionState,
        formData: FormData
      ) => {
        const result = await updateSupplier(previousState, formData);
        if (!result.error) setEditingSupplier(null);
        return result;
      },
      initialFormActionState
    );
  const [lines, setLines] = useState<PurchaseLine[]>([]);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [amountPaid, setAmountPaid] = useState("0");
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod | "">(enabledPaymentMethods[0] ?? "");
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
  const activeSuppliers = suppliers.filter((supplier) => supplier.isActive);
  const visibleSuppliers = suppliers.filter(
    (supplier) => supplier.isActive !== showInactiveSuppliers
  );
  const activeSupplierCount = activeSuppliers.length;
  const total = lines.reduce(
    (sum, line) =>
      sum + Number(line.quantity || 0) * Number(line.unitCost || 0),
    0
  );
  const paidCents =
    amountPaid === "" || !Number.isFinite(Number(amountPaid))
      ? null
      : Math.round(Number(amountPaid) * 100);
  const totalCents = Math.round(total * 100);
  const purchasePaymentMethod =
    selectedPaymentMethod !== "" &&
    enabledPaymentMethods.includes(selectedPaymentMethod)
      ? selectedPaymentMethod
      : enabledPaymentMethods[0] ?? "";
  const paymentPreviewStyle =
    paidCents === null
      ? "border-gray-200 bg-gray-50 text-gray-700"
      : paidCents > totalCents
        ? "border-red-200 bg-red-50 text-red-800"
        : paidCents === totalCents && totalCents > 0
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-amber-200 bg-amber-50 text-amber-900";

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
        unitId: item.unit.id,
        quantity: "1",
        unitCost: item.averageUnitCost,
      },
    ]);
  }

  function changeLineUnit(inventoryItemId: string, unitId: string) {
    const item = inventoryById.get(inventoryItemId);
    const selectedUnit = units.find((unit) => unit.id === unitId);
    if (!item || !selectedUnit) return;

    setLines((current) =>
      current.map((line) => {
        if (line.inventoryItemId !== inventoryItemId) return line;
        const currentUnit = units.find((unit) => unit.id === line.unitId);
        const conversionFactor = currentUnit
          ? getUnitConversionFactor(selectedUnit.symbol, currentUnit.symbol)
          : null;
        if (!conversionFactor) return line;
        return {
          ...line,
          unitId,
          unitCost: (
            Number(line.unitCost) * Number(conversionFactor)
          ).toFixed(4),
        };
      })
    );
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
      <SectionJump sections={[
        { id: "purchase-actions", label: "Record purchase or add supplier" },
        { id: "purchase-suppliers", label: "Supplier directory" },
        { id: "purchase-history", label: "Recent purchases" },
      ]} />
      <div id="purchase-actions" className="scroll-mt-24 grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card>
          <details open={inventory.length === 0}>
            <summary className="mb-4 cursor-pointer list-inside text-base font-bold text-gray-900">
              Record a purchase
              <span className="mt-0.5 block pl-5 text-xs font-normal text-gray-500">
                Enter quantities and unit cost in the purchase unit; stock and
                average costs are converted to the inventory unit.
              </span>
            </summary>
          {inventory.length === 0 ? (
            <p className="text-sm text-gray-500">
              Add an active inventory item before recording purchases.
            </p>
          ) : (
            <form action={purchaseAction} className="space-y-4">
              <input type="hidden" name="requestKey" value={requestKeys.purchase} />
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
                    const selectedUnit = units.find(
                      (unit) => unit.id === line.unitId
                    );
                    const compatibleUnits = units.filter(
                      (unit) =>
                        getUnitConversionFactor(
                          unit.symbol,
                          item.unit.symbol
                        ) !== null
                    );
                    return (
                      <div
                        key={item.id}
                        className="grid gap-3 rounded-xl border border-gray-200 p-4 sm:grid-cols-[minmax(0,1fr)_8rem_7rem_8rem_auto]"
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
                        <div>
                          <label
                            htmlFor={`purchase-unit-${item.id}`}
                            className="mb-1 block text-xs font-semibold text-gray-700"
                          >
                            Purchase unit
                          </label>
                          <select
                            id={`purchase-unit-${item.id}`}
                            value={line.unitId}
                            onChange={(event) =>
                              changeLineUnit(item.id, event.target.value)
                            }
                            className="w-full rounded-xl border border-gray-300 bg-white px-2 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                          >
                            {compatibleUnits.map((unit) => (
                              <option key={unit.id} value={unit.id}>
                                {unit.symbol}
                              </option>
                            ))}
                          </select>
                        </div>
                        <Input
                          id={`purchase-quantity-${item.id}`}
                          label={`Quantity (${selectedUnit?.symbol ?? item.unit.symbol})`}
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
                          label={`Cost / ${selectedUnit?.symbol ?? item.unit.symbol}`}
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
                        <p className="text-right text-xs text-gray-500 sm:col-span-5">
                          Line total:{" "}
                          {formatUGX(
                            Number(line.quantity || 0) *
                              Number(line.unitCost || 0)
                          )}
                          {selectedUnit &&
                            selectedUnit.symbol !== item.unit.symbol && (
                              <span>
                                {" "}
                                · Stock received in {item.unit.symbol}
                              </span>
                            )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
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
                    {activeSuppliers.map((supplier) => (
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
                <div>
                  <label
                    htmlFor="purchasePaymentMethod"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Paid using
                  </label>
                  <select
                    id="purchasePaymentMethod"
                    name="paymentMethod"
                    value={purchasePaymentMethod}
                    onChange={(event) => {
                      const method = event.target.value;
                      if (
                        method === "CASH" ||
                        method === "BANK_TRANSFER" ||
                        method === "MTN_MOBILE_MONEY" ||
                        method === "AIRTEL_MONEY"
                      ) {
                        setSelectedPaymentMethod(method);
                      } else {
                        setSelectedPaymentMethod("");
                      }
                    }}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="">Select if paying now</option>
                    {enabledPaymentMethods.map((method) => (
                      <option key={method} value={method}>
                        {PAYMENT_METHOD_LABELS[method]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {enabledPaymentMethods.length === 0 && (
                <p className="text-xs text-amber-800">
                  All payment methods are disabled. You can still record this
                  purchase unpaid.
                </p>
              )}
              <div
                aria-live="polite"
                className={`rounded-xl border p-3 text-sm ${paymentPreviewStyle}`}
              >
                {totalCents === 0 ? (
                  <p>Add purchase items to calculate the supplier balance.</p>
                ) : paidCents === null ? (
                  <p>Enter the payment amount to see the remaining balance.</p>
                ) : paidCents > totalCents ? (
                  <p className="font-semibold">
                    Payment is more than the purchase total. Reduce the amount
                    paid.
                  </p>
                ) : paidCents === totalCents && totalCents > 0 ? (
                  <p className="font-semibold">
                    Paid in full: {formatUGX((paidCents / 100).toFixed(2))}
                  </p>
                ) : (
                  <p>
                    Supplier balance after this payment:{" "}
                    <span className="font-bold">
                      {formatUGX(((totalCents - paidCents) / 100).toFixed(2))}
                    </span>
                  </p>
                )}
              </div>
              {!hasOpenSession &&
                enabledPaymentMethods.includes("CASH") && (
                <p className="text-xs text-amber-800">
                  Cash payments require an open session. Other enabled payment
                  methods do not affect till cash.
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
                disabled={
                  purchasePending ||
                  lines.length === 0 ||
                  (paidCents !== null &&
                    paidCents > 0 &&
                    (!purchasePaymentMethod ||
                      (purchasePaymentMethod === "CASH" && !hasOpenSession)))
                }
              >
                {purchasePending ? "Recording purchase..." : "Record purchase"}
              </Button>
              <ActionMessage
                error={purchaseState.error}
                message={purchaseState.message}
              />
            </form>
          )}
          </details>
        </Card>

        <Card>
          <details>
            <summary className="mb-4 cursor-pointer list-inside text-base font-bold text-gray-900">
              Add supplier
              <span className="mt-0.5 block pl-5 text-xs font-normal text-gray-500">
                Save supplier contact details for future purchases.
              </span>
            </summary>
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
          </form>
          </details>
        </Card>
      </div>

      <Card id="purchase-suppliers">
        <CardHeader
          title="Supplier directory"
          description={`${visibleSuppliers.length} ${showInactiveSuppliers ? "deactivated" : "active"} supplier${visibleSuppliers.length === 1 ? "" : "s"}`}
          action={
            <div
              aria-label="Filter suppliers by status"
              className="inline-flex rounded-xl bg-gray-100 p-1"
            >
              <button
                type="button"
                aria-pressed={!showInactiveSuppliers}
                onClick={() => setShowInactiveSuppliers(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  showInactiveSuppliers
                    ? "text-gray-600 hover:text-gray-900"
                    : "bg-white text-gray-900 shadow-sm"
                }`}
              >
                Active ({activeSupplierCount})
              </button>
              <button
                type="button"
                aria-pressed={showInactiveSuppliers}
                onClick={() => setShowInactiveSuppliers(true)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  showInactiveSuppliers
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Deactivated ({suppliers.length - activeSupplierCount})
              </button>
            </div>
          }
        />
        {editingSupplier && (
          <details key={editingSupplier.id} open className="mb-5">
            <summary className="cursor-pointer list-inside rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-sm font-bold text-gray-900">
              Edit {editingSupplier.name}
            </summary>
            <form
              action={supplierUpdateAction}
              className="grid gap-4 rounded-b-xl border border-t-0 border-amber-200 bg-amber-50/50 p-4 sm:grid-cols-2"
            >
            <input type="hidden" name="id" value={editingSupplier.id} />
            <Input
              id="editSupplierName"
              name="name"
              label="Supplier name"
              required
              minLength={2}
              maxLength={100}
              defaultValue={editingSupplier.name}
            />
            <Input
              id="editSupplierPhone"
              name="phone"
              label="Phone (optional)"
              maxLength={40}
              defaultValue={editingSupplier.phone ?? ""}
            />
            <Input
              id="editSupplierEmail"
              name="email"
              label="Email (optional)"
              type="email"
              maxLength={254}
              defaultValue={editingSupplier.email ?? ""}
            />
            <Input
              id="editSupplierAddress"
              name="address"
              label="Address (optional)"
              maxLength={250}
              defaultValue={editingSupplier.address ?? ""}
            />
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="submit" disabled={supplierUpdatePending}>
                {supplierUpdatePending ? "Saving..." : "Save supplier"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingSupplier(null)}
              >
                Cancel
              </Button>
              <ActionMessage
                error={supplierUpdateState.error}
                message={supplierUpdateState.message}
              />
            </div>
            </form>
          </details>
        )}
        {visibleSuppliers.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            {showInactiveSuppliers
              ? "No deactivated suppliers."
              : "No active suppliers yet. Add your first supplier above."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Address</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleSuppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-900">
                      {supplier.name}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {supplier.phone ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {supplier.email ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {supplier.address ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={supplier.isActive ? "success" : "neutral"}>
                        {supplier.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingSupplier(supplier)}
                        >
                          Edit
                        </Button>
                        <form action={setSupplierActive}>
                          <input
                            type="hidden"
                            name="id"
                            value={supplier.id}
                          />
                          <input
                            type="hidden"
                            name="isActive"
                            value={String(!supplier.isActive)}
                          />
                          <Button
                            type="submit"
                            size="sm"
                            variant={supplier.isActive ? "outline" : "secondary"}
                          >
                            {supplier.isActive ? "Deactivate" : "Activate"}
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

      <Card id="purchase-history">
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
                  <th className="px-4 py-3 text-right font-semibold">Paid by</th>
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
                    <td className="px-4 py-3 text-right text-xs text-gray-600">
                      {purchase.paymentMethods.length > 0
                        ? [
                            ...new Set(
                              purchase.paymentMethods.map(
                                (method) => PAYMENT_METHOD_LABELS[method]
                              )
                            ),
                          ].join(", ")
                        : "Unpaid"}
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
                          requestKey={requestKeys.payments[purchase.id]}
                          remaining={(
                            Number(purchase.totalAmount) -
                            Number(purchase.amountPaid)
                          ).toFixed(2)}
                          hasOpenSession={hasOpenSession}
                          enabledPaymentMethods={enabledPaymentMethods}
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
