CREATE TYPE "CashMovementType_new" AS ENUM (
    'OPENING_FLOAT',
    'SALE_IN',
    'SALE_REVERSAL',
    'EXPENSE_OUT',
    'SUPPLIER_PAYMENT_OUT',
    'OWNER_CONTRIBUTION',
    'OWNER_WITHDRAWAL',
    'ADJUSTMENT'
);

ALTER TABLE "CashMovement"
    ALTER COLUMN "type" TYPE "CashMovementType_new"
    USING ("type"::text::"CashMovementType_new");

DROP TYPE "CashMovementType";
ALTER TYPE "CashMovementType_new" RENAME TO "CashMovementType";

CREATE TABLE "IdempotencyRequest" (
    "requestKey" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdempotencyRequest_pkey" PRIMARY KEY ("requestKey")
);

CREATE INDEX "IdempotencyRequest_operation_sourceId_idx"
    ON "IdempotencyRequest"("operation", "sourceId");

INSERT INTO "Account" (
    "id", "code", "name", "type", "isSystem", "isActive", "createdAt", "updatedAt"
) VALUES (
    'account-6100-cash-over-short', '6100', 'Cash Over/Short', 'EXPENSE', TRUE, TRUE,
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO UPDATE SET
    "name" = EXCLUDED."name",
    "type" = EXCLUDED."type",
    "isSystem" = TRUE,
    "isActive" = TRUE,
    "updatedAt" = CURRENT_TIMESTAMP;
