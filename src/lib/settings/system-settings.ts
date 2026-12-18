import type { Prisma, PaymentMethod } from "../../../generated/prisma/client";
export type { PaymentMethod } from "../../../generated/prisma/client";

export const PAYMENT_METHODS = [
  "CASH",
  "BANK_TRANSFER",
  "MTN_MOBILE_MONEY",
  "AIRTEL_MONEY",
] as const satisfies readonly PaymentMethod[];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  MOBILE_MONEY: "Mobile Money",
  MTN_MOBILE_MONEY: "MTN Mobile Money",
  AIRTEL_MONEY: "Airtel Money",
};

export const PAYMENT_METHOD_ACCOUNT_CODES: Record<PaymentMethod, string> = {
  CASH: "1000",
  BANK_TRANSFER: "1010",
  MOBILE_MONEY: "1020",
  MTN_MOBILE_MONEY: "1030",
  AIRTEL_MONEY: "1040",
};

export function parsePaymentMethod(value: string): PaymentMethod | undefined {
  return PAYMENT_METHODS.find((method) => method === value);
}

export const SYSTEM_SETTINGS_SELECT = {
  cashPaymentsEnabled: true,
  bankTransferPaymentsEnabled: true,
  mtnMobileMoneyPaymentsEnabled: true,
  airtelMoneyPaymentsEnabled: true,
  monitorEnabled: true,
} satisfies Prisma.BusinessSettingsSelect;

export type SystemSettingsValues = {
  cashPaymentsEnabled: boolean;
  bankTransferPaymentsEnabled: boolean;
  mtnMobileMoneyPaymentsEnabled: boolean;
  airtelMoneyPaymentsEnabled: boolean;
  monitorEnabled: boolean;
};

export type PaymentAvailability = Pick<
  SystemSettingsValues,
  | "cashPaymentsEnabled"
  | "bankTransferPaymentsEnabled"
  | "mtnMobileMoneyPaymentsEnabled"
  | "airtelMoneyPaymentsEnabled"
>;

export function isPaymentMethodEnabled(
  settings: PaymentAvailability,
  method: PaymentMethod
): boolean {
  switch (method) {
    case "CASH":
      return settings.cashPaymentsEnabled;
    case "BANK_TRANSFER":
      return settings.bankTransferPaymentsEnabled;
    case "MOBILE_MONEY":
      return false;
    case "MTN_MOBILE_MONEY":
      return settings.mtnMobileMoneyPaymentsEnabled;
    case "AIRTEL_MONEY":
      return settings.airtelMoneyPaymentsEnabled;
  }
}

export function getEnabledPaymentMethods(
  settings: PaymentAvailability
): PaymentMethod[] {
  return PAYMENT_METHODS.filter((method) =>
    isPaymentMethodEnabled(settings, method)
  );
}
