ALTER TYPE "PaymentMethod" ADD VALUE 'BANK_TRANSFER';
ALTER TYPE "PaymentMethod" ADD VALUE 'MOBILE_MONEY';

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
    ('account_bank_1010', '1010', 'Bank Account', 'ASSET', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('account_mobile_money_1020', '1020', 'Mobile Money Wallet', 'ASSET', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
