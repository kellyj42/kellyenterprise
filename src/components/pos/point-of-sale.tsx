"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { completeSale, reverseSale } from "../../../app/(app)/pos/actions";
import { formatUGX } from "@/lib/currency";
import { initialFormActionState } from "@/lib/form-action-state";
import {
  parsePaymentMethod,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/lib/settings/system-settings";

interface PosProduct {
  id: string;
  sku: string;
  name: string;
  size: string | null;
  sellingPrice: string;
  stock: string;
  unit: string;
}

interface PointOfSaleProps {
  checkoutRequestKey: string;
  hasOpenSession: boolean;
  enabledPaymentMethods: PaymentMethod[];
  products: PosProduct[];
  recentSales: Array<{
    id: string;
    receiptNumber: string;
    saleDate: string;
    totalAmount: string;
    status: "COMPLETED" | "REVERSED";
    itemCount: number;
    paymentMethod: PaymentMethod;
    reversalRequestKey: string;
  }>;
}

interface CartLine {
  productId: string;
  quantity: string;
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

export function PointOfSale({
  checkoutRequestKey,
  hasOpenSession,
  enabledPaymentMethods,
  products,
  recentSales,
}: PointOfSaleProps) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [amountReceived, setAmountReceived] = useState("");
  const [receivedTouched, setReceivedTouched] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod | "">(
      enabledPaymentMethods[0] ?? ""
    );
  const [state, action, pending] = useActionState(
    async (previousState: typeof initialFormActionState, formData: FormData) => {
      const result = await completeSale(previousState, formData);
      if (!result.error) {
        setCart([]);
        setAmountReceived("");
        setReceivedTouched(false);
      }
      return result;
    },
    initialFormActionState
  );
  const productsById = new Map(products.map((product) => [product.id, product]));
  const total = cart.reduce((sum, line) => {
    const product = productsById.get(line.productId);
    return sum + Number(product?.sellingPrice ?? 0) * Number(line.quantity || 0);
  }, 0);
  const paymentMethod =
    selectedPaymentMethod !== "" &&
    enabledPaymentMethods.includes(selectedPaymentMethod)
      ? selectedPaymentMethod
      : enabledPaymentMethods[0] ?? "";
  const canAddProduct =
    hasOpenSession ||
    enabledPaymentMethods.some((method) => method !== "CASH");
  const nonCashPaymentMethods = enabledPaymentMethods
    .filter((method) => method !== "CASH")
    .map((method) => PAYMENT_METHOD_LABELS[method]);

  function addProduct(productId: string) {
    setCart((current) => {
      const existing = current.find((line) => line.productId === productId);
      if (!existing) {
        return [...current, { productId, quantity: "1" }];
      }

      return current.map((line) =>
        line.productId === productId
          ? { ...line, quantity: String(Number(line.quantity || 0) + 1) }
          : line
      );
    });
  }

  function setQuantity(productId: string, quantity: string) {
    setCart((current) =>
      current.map((line) =>
        line.productId === productId ? { ...line, quantity } : line
      )
    );
  }

  function removeProduct(productId: string) {
    setCart((current) =>
      current.filter((line) => line.productId !== productId)
    );
  }

  const checkoutDisabled =
    pending ||
    !paymentMethod ||
    (paymentMethod === "CASH" && !hasOpenSession) ||
    products.length === 0 ||
    cart.length === 0;

  return (
    <div className="space-y-6">
      {!hasOpenSession && enabledPaymentMethods.includes("CASH") && (
        <Card>
          <p className="text-sm text-amber-800">
            Cash sales need an open till session.
            {nonCashPaymentMethods.length > 0 &&
              ` ${nonCashPaymentMethods.join(" and ")} sales do not affect till cash.`}{" "}
            {!canAddProduct && (
              <Link href="/cash" className="font-semibold underline">
                Go to Cash &amp; Shifts
              </Link>
            )}
          </p>
        </Card>
      )}
      {enabledPaymentMethods.length === 0 && (
        <Card>
          <p role="alert" className="text-sm text-amber-800">
            All payment methods are disabled. Re-enable one in Settings before
            completing a sale.
          </p>
        </Card>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(22rem,1fr)]">
        <Card>
          <CardHeader
            title="Available products"
            description="Only active finished goods with available stock can be sold."
          />
          {products.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">
              No in-stock finished goods are available. Add products and
              inventory in the Products and Inventory sections.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {product.name}
                      {product.size ? ` · ${product.size}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {product.sku} · {product.stock} {product.unit} in stock
                    </p>
                    <p className="mt-2 text-sm font-bold text-gray-900">
                      {formatUGX(product.sellingPrice)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!canAddProduct}
                    onClick={() => addProduct(product.id)}
                  >
                    Add
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Current sale"
            description={`${cart.length} line${cart.length === 1 ? "" : "s"}`}
          />
          {cart.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              Add products to start a sale.
            </p>
          ) : (
            <form action={action} className="space-y-4">
              <input type="hidden" name="requestKey" value={checkoutRequestKey} />
              <input
                type="hidden"
                name="items"
                value={JSON.stringify(cart)}
              />
              <div className="space-y-3">
                {cart.map((line) => {
                  const product = productsById.get(line.productId);
                  if (!product) return null;
                  const lineTotal =
                    Number(product.sellingPrice) * Number(line.quantity || 0);

                  return (
                    <div
                      key={product.id}
                      className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">
                          {product.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatUGX(product.sellingPrice)} each
                        </p>
                      </div>
                      <Input
                        id={`quantity-${product.id}`}
                        aria-label={`Quantity for ${product.name}`}
                        type="number"
                        min="0.0001"
                        max={product.stock}
                        step="0.0001"
                        value={line.quantity}
                        onChange={(event) =>
                          setQuantity(product.id, event.target.value)
                        }
                      />
                      <button
                        type="button"
                        onClick={() => removeProduct(product.id)}
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                        aria-label={`Remove ${product.name}`}
                      >
                        Remove
                      </button>
                      <p className="col-span-3 text-right text-xs font-semibold text-gray-700">
                        {formatUGX(lineTotal)}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-gray-100 pt-4">
                <div className="flex justify-between text-base font-bold text-gray-900">
                  <span>Total due</span>
                  <span>{formatUGX(total)}</span>
                </div>
                <div className="mt-4">
                  <label
                    htmlFor="salePaymentMethod"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Payment method
                  </label>
                  <select
                    id="salePaymentMethod"
                    name="paymentMethod"
                    required
                    value={paymentMethod}
                    onChange={(event) => {
                      const method = parsePaymentMethod(event.target.value);
                      if (method && enabledPaymentMethods.includes(method)) {
                        setSelectedPaymentMethod(method);
                      }
                    }}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none"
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
                </div>
                {paymentMethod === "CASH" ? (
                  <Input
                    id="amountReceived"
                    name="amountReceived"
                    label="Cash received (UGX)"
                    type="number"
                    min={total.toFixed(2)}
                    step="0.01"
                    required
                    value={
                      receivedTouched ? amountReceived : total.toFixed(2)
                    }
                    onChange={(event) => {
                      setReceivedTouched(true);
                      setAmountReceived(event.target.value);
                    }}
                    className="mt-4"
                  />
                ) : (
                  <>
                    <input
                      type="hidden"
                      name="amountReceived"
                      value={total.toFixed(2)}
                    />
                    <p className="mt-3 text-xs text-gray-500">
                      Record the exact sale total as paid by{" "}
                      {paymentMethod
                        ? PAYMENT_METHOD_LABELS[paymentMethod]
                        : "the selected method"}.
                    </p>
                  </>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={checkoutDisabled}
              >
                {pending
                  ? "Completing sale..."
                  : paymentMethod
                    ? `Complete ${PAYMENT_METHOD_LABELS[paymentMethod]} sale`
                    : "Complete sale"}
              </Button>
              <ActionMessage error={state.error} message={state.message} />
            </form>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Recent sales"
          description="Latest completed receipts"
        />
        {recentSales.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            No completed sales yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Receipt</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 text-right font-semibold">Lines</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 text-right font-semibold">Paid by</th>
                  <th className="px-4 py-3 text-right font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Correction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentSales.map((sale) => (
                  <tr key={sale.id}>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-900">
                      <a className="underline decoration-amber-400 underline-offset-2" href={`/pos/receipt/${sale.id}`}>{sale.receiptNumber}</a>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {sale.saleDate}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-600">
                      {sale.itemCount}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                      {formatUGX(sale.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-600">
                      {PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge tone={sale.status === "COMPLETED" ? "success" : "neutral"}>{sale.status === "COMPLETED" ? "Completed" : "Reversed"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {sale.status === "COMPLETED" ? <SaleReversalForm saleId={sale.id} requestKey={sale.reversalRequestKey} /> : <span className="text-xs text-gray-500">Receipt retained</span>}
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

function SaleReversalForm({ saleId, requestKey }: { saleId: string; requestKey: string }) {
  const [state, action, pending] = useActionState(reverseSale, initialFormActionState);
  return (
    <form
      action={action}
      className="flex min-w-52 flex-col items-end gap-2"
      onSubmit={(event) => {
        if (!window.confirm("Reverse this sale, refund the customer, and restore its stock?")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="saleId" value={saleId} />
      <input type="hidden" name="requestKey" value={requestKey} />
      <input
        name="reason"
        required
        minLength={3}
        maxLength={250}
        placeholder="Reason for reversal"
        aria-label="Reason for sale reversal"
        className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs"
      />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Reversing..." : "Reverse sale"}
      </Button>
      <ActionMessage error={state.error} message={state.message} />
    </form>
  );
}
