"use client";

export function PrintReceiptButton() {
  return <button type="button" onClick={() => window.print()} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white">Print receipt</button>;
}
