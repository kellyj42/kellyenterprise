ALTER TABLE "BusinessSettings"
ADD COLUMN "cashPaymentsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "bankTransferPaymentsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "mobileMoneyPaymentsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "monitorEnabled" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "PurchasePayment" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchasePayment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PurchasePayment_purchaseId_paidAt_idx"
ON "PurchasePayment"("purchaseId", "paidAt");

ALTER TABLE "PurchasePayment"
ADD CONSTRAINT "PurchasePayment_purchaseId_fkey"
FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PurchasePayment"
ADD CONSTRAINT "PurchasePayment_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "PurchasePayment" (
    "id",
    "purchaseId",
    "amount",
    "paymentMethod",
    "paidAt",
    "createdById",
    "createdAt"
)
SELECT
    'legacy-purchase-payment-' || "id",
    "id",
    "amountPaid",
    'CASH',
    "purchaseDate",
    "createdById",
    "purchaseDate"
FROM "Purchase"
WHERE "amountPaid" > 0;
