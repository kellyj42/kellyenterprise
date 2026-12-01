// src/lib/currency.ts
import { BUSINESS_LOCALE } from "./timezones";

export function formatUGX(amount: number | string): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) {
    throw new Error("Invalid UGX amount");
  }

  return new Intl.NumberFormat(BUSINESS_LOCALE, {
    style: "currency",
    currency: "UGX",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(numeric);
}