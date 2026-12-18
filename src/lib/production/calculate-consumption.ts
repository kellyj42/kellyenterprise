import { Prisma } from "../../../generated/prisma/client";

export function calculateProductionConsumption({
  recipeQuantity,
  plannedOutput,
  recipeYield,
  actualQuantity,
  unitConversionFactor,
  averageStockUnitCost,
  stockBalance,
}: {
  recipeQuantity: Prisma.Decimal;
  plannedOutput: Prisma.Decimal;
  recipeYield: Prisma.Decimal;
  actualQuantity: Prisma.Decimal;
  unitConversionFactor: string;
  averageStockUnitCost: Prisma.Decimal;
  stockBalance: Prisma.Decimal;
}) {
  const expectedQuantity = recipeQuantity
    .times(plannedOutput)
    .dividedBy(recipeYield)
    .toDecimalPlaces(4);
  const actual = actualQuantity.toDecimalPlaces(4);
  const variance = actual.minus(expectedQuantity).toDecimalPlaces(4);
  const wastage = variance.greaterThan(0) ? variance : new Prisma.Decimal(0);
  const conversionFactor = new Prisma.Decimal(unitConversionFactor);
  const stockConsumption = actual
    .times(conversionFactor)
    .toDecimalPlaces(4);
  const totalCost = averageStockUnitCost
    .times(stockConsumption)
    .toDecimalPlaces(2);
  const recipeUnitCost = averageStockUnitCost
    .times(conversionFactor)
    .toDecimalPlaces(4);

  return {
    expectedQuantity,
    actualQuantity: actual,
    variance,
    wastage,
    stockConsumption,
    totalCost,
    recipeUnitCost,
    balanceAfter: stockBalance.minus(stockConsumption),
  };
}
