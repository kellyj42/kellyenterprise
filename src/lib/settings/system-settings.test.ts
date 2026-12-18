import assert from "node:assert/strict";
import test from "node:test";
import {
  getEnabledPaymentMethods,
  isPaymentMethodEnabled,
  PAYMENT_METHOD_ACCOUNT_CODES,
} from "./system-settings";

test("payment availability and ledger accounts match each payment method", () => {
  const settings = {
    cashPaymentsEnabled: false,
    bankTransferPaymentsEnabled: true,
    mtnMobileMoneyPaymentsEnabled: false,
    airtelMoneyPaymentsEnabled: true,
  };

  assert.deepEqual(getEnabledPaymentMethods(settings), [
    "BANK_TRANSFER",
    "AIRTEL_MONEY",
  ]);
  assert.equal(isPaymentMethodEnabled(settings, "CASH"), false);
  assert.equal(isPaymentMethodEnabled(settings, "BANK_TRANSFER"), true);
  assert.equal(isPaymentMethodEnabled(settings, "MOBILE_MONEY"), false);
  assert.equal(isPaymentMethodEnabled(settings, "MTN_MOBILE_MONEY"), false);
  assert.equal(isPaymentMethodEnabled(settings, "AIRTEL_MONEY"), true);
  assert.deepEqual(PAYMENT_METHOD_ACCOUNT_CODES, {
    CASH: "1000",
    BANK_TRANSFER: "1010",
    MOBILE_MONEY: "1020",
    MTN_MOBILE_MONEY: "1030",
    AIRTEL_MONEY: "1040",
  });
});
