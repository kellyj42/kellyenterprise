import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../prisma";
import { recordStocktakeInTransaction } from "./record-stocktake";

after(async () => {
  await prisma.$disconnect();
});

test("stocktake reconciles inventory and posts a balanced journal atomically", async () => {
  const [database] = await prisma.$queryRaw<Array<{ database: string }>>`
    SELECT current_database() AS database
  `;
  assert.ok(
    database?.database === "test" || database?.database.endsWith("_test"),
    "Integration tests require a database named 'test' or ending in '_test'."
  );

  const unit = await prisma.unitOfMeasure.findFirst({
    select: { id: true },
  });
  assert.ok(unit, "Seed a unit of measure before running this test.");

  const inventoryItem = await prisma.inventoryItem.create({
    data: {
      sku: `STK-${randomUUID()}`,
      name: "Stocktake integration test item",
      type: "RAW_MATERIAL",
      unitId: unit.id,
      currentStock: "10",
      averageUnitCost: "2000",
    },
    select: { id: true },
  });
  const rollbackError = new Error("rollback stocktake integration test");
  let stocktakeId: string | null = null;

  try {
    await assert.rejects(
      prisma.$transaction(async (tx) => {
        const result = await recordStocktakeInTransaction(tx, {
          inventoryItemId: inventoryItem.id,
          countedQty: new Prisma.Decimal("8"),
          reason: "Test stock shortage",
          createdById: null,
        });
        stocktakeId = result.id;

        const stocktake = await tx.stocktake.findUniqueOrThrow({
          where: { id: result.id },
          include: {
            journalEntry: {
              include: { lines: { include: { account: true } } },
            },
          },
        });
        assert.equal(stocktake.systemQty.toString(), "10");
        assert.equal(stocktake.countedQty.toString(), "8");
        assert.equal(stocktake.variance.toString(), "-2");
        assert.ok(stocktake.journalEntry);

        const debits = stocktake.journalEntry.lines.reduce(
          (total, line) => total.plus(line.debit),
          new Prisma.Decimal(0)
        );
        const credits = stocktake.journalEntry.lines.reduce(
          (total, line) => total.plus(line.credit),
          new Prisma.Decimal(0)
        );
        assert.ok(debits.equals(new Prisma.Decimal("4000")));
        assert.ok(credits.equals(debits));

        const movement = await tx.stockMovement.findFirstOrThrow({
          where: {
            referenceType: "PHYSICAL_STOCKTAKE",
            referenceId: stocktake.id,
          },
        });
        assert.equal(movement.quantityChange.toString(), "-2");
        assert.equal(movement.balanceAfter.toString(), "8");
        throw rollbackError;
      }),
      (error: unknown) =>
        error instanceof Error && error.message === rollbackError.message
    );

    assert.ok(stocktakeId);
    assert.equal(
      await prisma.stocktake.count({ where: { id: stocktakeId } }),
      0
    );
    assert.equal(
      await prisma.journalEntry.count({
        where: { idempotencyKey: `stocktake:${stocktakeId}` },
      }),
      0
    );
    const unchangedItem = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: inventoryItem.id },
      select: { currentStock: true },
    });
    assert.equal(unchangedItem.currentStock.toString(), "10");
  } finally {
    await prisma.inventoryItem.delete({ where: { id: inventoryItem.id } });
  }
});
