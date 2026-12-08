import assert from "node:assert/strict";
import test from "node:test";
import { getUnitConversionFactor } from "./conversion";

test("converts between the supported weight and volume units", () => {
  assert.equal(getUnitConversionFactor("g", "kg"), "0.001");
  assert.equal(getUnitConversionFactor("kg", "g"), "1000");
  assert.equal(getUnitConversionFactor("ml", "L"), "0.001");
  assert.equal(getUnitConversionFactor("L", "ml"), "1000");
});

test("does not convert between incompatible or unknown units", () => {
  assert.equal(getUnitConversionFactor("kg", "ml"), null);
  assert.equal(getUnitConversionFactor("pack", "pcs"), null);
});
