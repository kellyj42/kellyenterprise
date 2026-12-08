CREATE TABLE "Stocktake" (
    "id" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "systemQty" DECIMAL(14,4) NOT NULL,
    "countedQty" DECIMAL(14,4) NOT NULL,
    "variance" DECIMAL(14,4) NOT NULL,
    "reason" TEXT NOT NULL,
    "journalEntryId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Stocktake_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Stocktake_inventoryItemId_createdAt_idx"
    ON "Stocktake"("inventoryItemId", "createdAt");

CREATE UNIQUE INDEX "Stocktake_journalEntryId_key"
    ON "Stocktake"("journalEntryId");

ALTER TABLE "Stocktake"
    ADD CONSTRAINT "Stocktake_inventoryItemId_fkey"
    FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Stocktake"
    ADD CONSTRAINT "Stocktake_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Stocktake"
    ADD CONSTRAINT "Stocktake_journalEntryId_fkey"
    FOREIGN KEY ("journalEntryId") REFERENCES "JournalEntry"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
