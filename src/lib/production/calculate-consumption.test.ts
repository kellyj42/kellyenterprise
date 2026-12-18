import assert from "node:assert/strict";
import { test } from "node:test";
import { Prisma } from "../../../generated/prisma/client";
import { productionBatchSchema } from "../../schemas/production";
import { calculateProductionConsumption } from "./calculate-consumption";

test("validates actual ingredient quantities while allowing an unused ingredient", () => {
  const parsed = productionBatchSchema.safeParse({
    recipeId: "recipe-1",
    plannedQty: "1",
    actualQty: "1",
    consumptions: [{ inventoryItemId: "ingredient-1", quantity: "0" }],
  });

  assert.equal(parsed.success, true);
});

test("rejects negative actual ingredient quantities", () => {
  const parsed = productionBatchSchema.safeParse({
    recipeId: "recipe-1",
    plannedQty: "1",
    actualQty: "1",
    consumptions: [{ inventoryItemId: "ingredient-1", quantity: "-0.1" }],
  });

  assert.equal(parsed.success, false);
});

test("records actual ingredient overuse as wastage and costs the stock consumed", () => {
  const result = calculateProductionConsumption({
    recipeQuantity: new Prisma.Decimal("0.75"),
    plannedOutput: new Prisma.Decimal("10"),
    recipeYield: new Prisma.Decimal("1"),
    actualQuantity: new Prisma.Decimal("8.2"),
    unitConversionFactor: "1",
    averageStockUnitCost: new Prisma.Decimal("2000"),
    stockBalance: new Prisma.Decimal("20"),
  });

  assert.equal(result.expectedQuantity.toString(), "7.5");
  assert.equal(result.actualQuantity.toString(), "8.2");
  assert.equal(result.variance.toString(), "0.7");
  assert.equal(result.wastage.toString(), "0.7");
  assert.equal(result.stockConsumption.toString(), "8.2");
  assert.equal(result.totalCost.toString(), "16400");
  assert.equal(result.balanceAfter.toString(), "11.8");
});

test("records underuse as a negative variance without treating it as wastage", () => {
  const result = calculateProductionConsumption({
    recipeQuantity: new Prisma.Decimal("500"),
    plannedOutput: new Prisma.Decimal("2"),
    recipeYield: new Prisma.Decimal("1"),
    actualQuantity: new Prisma.Decimal("800"),
    unitConversionFactor: "0.001",
    averageStockUnitCost: new Prisma.Decimal("3000"),
    stockBalance: new Prisma.Decimal("5"),
  });

  assert.equal(result.expectedQuantity.toString(), "1000");
  assert.equal(result.actualQuantity.toString(), "800");
  assert.equal(result.variance.toString(), "-200");
  assert.equal(result.wastage.toString(), "0");
  assert.equal(result.stockConsumption.toString(), "0.8");
  assert.equal(result.totalCost.toString(), "2400");
  assert.equal(result.balanceAfter.toString(), "4.2");
});

test("allows a recipe ingredient to be unused in a batch", () => {
  const result = calculateProductionConsumption({
    recipeQuantity: new Prisma.Decimal("2"),
    plannedOutput: new Prisma.Decimal("1"),
    recipeYield: new Prisma.Decimal("1"),
    actualQuantity: new Prisma.Decimal("0"),
    unitConversionFactor: "1",
    averageStockUnitCost: new Prisma.Decimal("500"),
    stockBalance: new Prisma.Decimal("4"),
  });

  assert.equal(result.variance.toString(), "-2");
  assert.equal(result.wastage.toString(), "0");
  assert.equal(result.stockConsumption.toString(), "0");
  assert.equal(result.totalCost.toString(), "0");
  assert.equal(result.balanceAfter.toString(), "4");
});
