import { Prisma } from "../../../generated/prisma/client";
import { postJournalEntry } from "@/lib/accounting/post-journal-entry";
import { claimIdempotencyKey, completeIdempotencyKey } from "@/lib/accounting/idempotency";

interface RecordStocktakeInput {
  inventoryItemId: string;
  countedQty: Prisma.Decimal;
  reason: string;
  createdById: string | null;
  requestKey?: string;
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

  if (input.requestKey) {
    const request = await claimIdempotencyKey(tx, input.requestKey, "STOCKTAKE");
    if (request.replayed) {
      const previous = await tx.stocktake.findUniqueOrThrow({
        where: { id: request.sourceId },
        select: { id: true, variance: true, inventoryItem: { select: { name: true } } },
      });
      return {
        id: previous.id,
        itemName: previous.inventoryItem.name,
        variance: previous.variance,
        alreadyRecorded: true,
      };
    }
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
                accountCode: "5000",
                debit: new Prisma.Decimal(0),
                credit: varianceCost,
              },
            ]
          : [
              {
                accountCode: "5000",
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

  if (input.requestKey) {
    await completeIdempotencyKey(tx, input.requestKey, stocktake.id);
  }
  await tx.auditLog.create({
    data: {
      userId: input.createdById,
      action: "STOCKTAKE_RECORDED",
      entityType: "Stocktake",
      entityId: stocktake.id,
      details: {
        inventoryItemId: item.id,
        systemQty: item.currentStock.toString(),
        countedQty: input.countedQty.toString(),
        variance: variance.toString(),
      },
    },
  });

  return {
    id: stocktake.id,
    itemName: item.name,
    variance,
    alreadyRecorded: false,
  };
}
