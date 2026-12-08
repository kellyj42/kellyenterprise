import { Prisma } from "../../../generated/prisma/client";
import { postJournalEntry } from "@/lib/accounting/post-journal-entry";

interface RecordStocktakeInput {
  inventoryItemId: string;
  countedQty: Prisma.Decimal;
  reason: string;
  createdById: string | null;
}

export async function recordStocktakeInTransaction(
  tx: Prisma.TransactionClient,
  input: RecordStocktakeInput
) {
  const item = await tx.inventoryItem.findUnique({
    where: { id: input.inventoryItemId },
    select: {
      id: true,
      name: true,
      type: true,
      currentStock: true,
      averageUnitCost: true,
      isActive: true,
    },
  });
  if (!item?.isActive) {
    throw new Error("Choose an active inventory item.");
  }

  const variance = input.countedQty.minus(item.currentStock);
  const stocktake = await tx.stocktake.create({
    data: {
      inventoryItemId: item.id,
      systemQty: item.currentStock,
      countedQty: input.countedQty,
      variance,
      reason: input.reason,
      createdById: input.createdById,
    },
    select: { id: true },
  });

  if (!variance.isZero()) {
    await tx.inventoryItem.update({
      where: { id: item.id },
      data: { currentStock: input.countedQty },
    });
    await tx.stockMovement.create({
      data: {
        inventoryItemId: item.id,
        type: variance.isPositive() ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
        quantityChange: variance,
        balanceAfter: input.countedQty,
        unitCost: item.averageUnitCost,
        totalCost: item.averageUnitCost
          .times(variance.abs())
          .toDecimalPlaces(2),
        referenceType: "PHYSICAL_STOCKTAKE",
        referenceId: stocktake.id,
        notes: input.reason,
        createdById: input.createdById,
      },
    });

    const varianceCost = item.averageUnitCost
      .times(variance.abs())
      .toDecimalPlaces(2);
    if (varianceCost.greaterThan(0)) {
      const inventoryAccount = item.type === "RAW_MATERIAL" ? "1100" : "1200";
      const journalEntryId = await postJournalEntry(tx, {
        description: `Physical stocktake for ${item.name}`,
        sourceType: "STOCKTAKE",
        sourceId: stocktake.id,
        idempotencyKey: `stocktake:${stocktake.id}`,
        createdById: input.createdById,
        lines: variance.isPositive()
          ? [
              {
                accountCode: inventoryAccount,
                debit: varianceCost,
                credit: new Prisma.Decimal(0),
              },
              {
                accountCode: "6000",
                debit: new Prisma.Decimal(0),
                credit: varianceCost,
              },
            ]
          : [
              {
                accountCode: "6000",
                debit: varianceCost,
                credit: new Prisma.Decimal(0),
              },
              {
                accountCode: inventoryAccount,
                debit: new Prisma.Decimal(0),
                credit: varianceCost,
              },
            ],
      });
      await tx.stocktake.update({
        where: { id: stocktake.id },
        data: { journalEntryId },
      });
    }
  }

  return {
    id: stocktake.id,
    itemName: item.name,
    variance,
  };
}
