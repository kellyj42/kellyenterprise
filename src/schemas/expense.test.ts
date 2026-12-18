import assert from "node:assert/strict";
import test from "node:test";
import { expenseSchema } from "./expense";

test("expense amounts are whole UGX and payment methods are supported", () => {
  const baseExpense = {
    expenseCategoryId: "category-1",
    description: "Transport fare",
    amount: "1000",
    paymentMethod: "CASH",
  };

  assert.equal(expenseSchema.safeParse(baseExpense).success, true);
  assert.equal(
    expenseSchema.safeParse({
      ...baseExpense,
      paymentMethod: "MTN_MOBILE_MONEY",
    })
      .success,
    true
  );
  assert.equal(
    expenseSchema.safeParse({ ...baseExpense, paymentMethod: "AIRTEL_MONEY" })
      .success,
    true
  );
  assert.equal(
    expenseSchema.safeParse({ ...baseExpense, paymentMethod: "MOBILE_MONEY" })
      .success,
    false
  );
  assert.equal(
    expenseSchema.safeParse({ ...baseExpense, paymentMethod: "CHEQUE" })
      .success,
    false
  );
  assert.equal(
    expenseSchema.safeParse({ ...baseExpense, amount: "1000.50" }).success,
    false
  );
});
