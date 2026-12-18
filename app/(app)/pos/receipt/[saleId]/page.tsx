import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Card, CardHeader } from "@/components/ui/card";
import { formatUGX } from "@/lib/currency";
import { formatKampalaDateTime } from "@/lib/timezones";
import { prisma } from "@/lib/prisma";
import { PrintReceiptButton } from "@/components/pos/print-receipt-button";

export const instant = false;

export default async function ReceiptPage({ params }: { params: Promise<{ saleId: string }> }) {
  await connection();
  const { saleId } = await params;
  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    select: {
      receiptNumber: true, saleDate: true, subtotalAmount: true, discountAmount: true,
      totalAmount: true, status: true, reversalReason: true, reversedAt: true,
      items: { orderBy: { createdAt: "asc" }, select: { id: true, productName: true, productSize: true, quantity: true, unitPrice: true, lineTotal: true } },
      payments: { orderBy: { paidAt: "asc" }, select: { method: true, amountDue: true, amountReceived: true, changeDue: true } },
    },
  });
  if (!sale) notFound();
  const payment = sale.payments[0];
  return (
    <div className="mx-auto max-w-2xl space-y-5 print:max-w-none">
      <div className="flex justify-between print:hidden"><a className="text-sm underline" href="/pos">Back to Point of Sale</a><PrintReceiptButton /></div>
      <Card>
        <CardHeader title="K.E Popcorn" description={`Receipt ${sale.receiptNumber} · ${formatKampalaDateTime(sale.saleDate)}`} />
        {sale.status === "REVERSED" && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">REVERSED{sale.reversalReason ? ` · ${sale.reversalReason}` : ""}{sale.reversedAt ? ` · ${formatKampalaDateTime(sale.reversedAt)}` : ""}</p>}
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-xs uppercase text-gray-500"><th className="py-2">Item</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Price</th><th className="py-2 text-right">Total</th></tr></thead><tbody className="divide-y">{sale.items.map((item) => <tr key={item.id}><td className="py-3">{item.productName}{item.productSize ? ` · ${item.productSize}` : ""}</td><td className="py-3 text-right">{item.quantity.toString()}</td><td className="py-3 text-right">{formatUGX(item.unitPrice.toString())}</td><td className="py-3 text-right">{formatUGX(item.lineTotal.toString())}</td></tr>)}</tbody></table></div>
        <dl className="ml-auto mt-5 max-w-xs space-y-2 text-sm"><div className="flex justify-between"><dt>Subtotal</dt><dd>{formatUGX(sale.subtotalAmount.toString())}</dd></div><div className="flex justify-between"><dt>Discount</dt><dd>{formatUGX(sale.discountAmount.toString())}</dd></div><div className="flex justify-between border-t pt-2 font-bold"><dt>Total</dt><dd>{formatUGX(sale.totalAmount.toString())}</dd></div>{payment && <><div className="flex justify-between"><dt>Payment</dt><dd>{payment.method.replaceAll("_", " ")}</dd></div><div className="flex justify-between"><dt>Received</dt><dd>{formatUGX(payment.amountReceived.toString())}</dd></div><div className="flex justify-between"><dt>Change</dt><dd>{formatUGX(payment.changeDue.toString())}</dd></div></>}</dl>
        <p className="mt-6 text-center text-xs text-gray-500">Thank you for your purchase.</p>
      </Card>
    </div>
  );
}
