import assert from "node:assert/strict";
import test from "node:test";
import { getPreviousMonthPeriod } from "./period";

test("previous month period keeps matching calendar dates", () => {
  assert.deepEqual(
    getPreviousMonthPeriod({ from: "2026-12-01", to: "2026-12-07" }),
    { from: "2026-11-01", to: "2026-11-07" }
  );
});

test("previous month period clamps dates that do not exist", () => {
  assert.deepEqual(
    getPreviousMonthPeriod({ from: "2026-03-01", to: "2026-03-31" }),
    { from: "2026-02-01", to: "2026-02-28" }
  );
});

test("previous month period handles year boundaries", () => {
  assert.deepEqual(
    getPreviousMonthPeriod({ from: "2026-01-15", to: "2026-01-31" }),
    { from: "2025-12-15", to: "2025-12-31" }
  );
});
