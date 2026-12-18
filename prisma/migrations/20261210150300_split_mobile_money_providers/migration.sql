ALTER TYPE "PaymentMethod" ADD VALUE 'MTN_MOBILE_MONEY';
ALTER TYPE "PaymentMethod" ADD VALUE 'AIRTEL_MONEY';

ALTER TABLE "BusinessSettings"
ADD COLUMN "mtnMobileMoneyPaymentsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "airtelMoneyPaymentsEnabled" BOOLEAN NOT NULL DEFAULT true;

UPDATE "BusinessSettings"
SET
    "mtnMobileMoneyPaymentsEnabled" = "mobileMoneyPaymentsEnabled",
    "airtelMoneyPaymentsEnabled" = "mobileMoneyPaymentsEnabled";

ALTER TABLE "BusinessSettings"
DROP COLUMN "mobileMoneyPaymentsEnabled";

INSERT INTO "Account" (
    "id",
    "code",
    "name",
    "type",
    "isSystem",
    "isActive",
    "createdAt",
    "updatedAt"
)
VALUES
    ('account_mtn_mobile_money_1030', '1030', 'MTN Mobile Money Wallet', 'ASSET', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('account_airtel_money_1040', '1040', 'Airtel Money Wallet', 'ASSET', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
