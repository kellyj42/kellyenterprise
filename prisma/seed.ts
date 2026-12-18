import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { AccountType, PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set in the environment");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const chartOfAccounts: Array<{
  code: string;
  name: string;
  type: AccountType;
}> = [
  { code: "1000", name: "Cash on Hand", type: AccountType.ASSET },
  { code: "1010", name: "Bank Account", type: AccountType.ASSET },
  { code: "1020", name: "Mobile Money Wallet", type: AccountType.ASSET },
  { code: "1030", name: "MTN Mobile Money Wallet", type: AccountType.ASSET },
  { code: "1040", name: "Airtel Money Wallet", type: AccountType.ASSET },
  { code: "1100", name: "Raw Materials Inventory", type: AccountType.ASSET },
  { code: "1200", name: "Finished Goods Inventory", type: AccountType.ASSET },
  { code: "1300", name: "Equipment", type: AccountType.ASSET },
  { code: "2000", name: "Accounts Payable", type: AccountType.LIABILITY },
  { code: "3000", name: "Owner's Capital", type: AccountType.EQUITY },
  { code: "3100", name: "Owner's Drawings", type: AccountType.EQUITY },
  { code: "4000", name: "Sales Revenue", type: AccountType.INCOME },
  { code: "4100", name: "Sales Discounts", type: AccountType.CONTRA_REVENUE },
  { code: "5000", name: "Cost of Goods Sold", type: AccountType.EXPENSE },
  { code: "6000", name: "Operating Expenses", type: AccountType.EXPENSE },
  { code: "6100", name: "Cash Over/Short", type: AccountType.EXPENSE },
];

const initialProducts = [
  {
    sku: "POP-SM",
    name: "Small Popcorn",
    size: "Small",
    sellingPrice: "500.00",
  },
  {
    sku: "POP-MD",
    name: "Medium Popcorn",
    size: "Medium",
    sellingPrice: "1000.00",
  },
  {
    sku: "POP-LG",
    name: "Large Popcorn",
    size: "Large",
    sellingPrice: "2000.00",
  },
];

const defaultUnits = [
  { name: "Kilogram", symbol: "kg" },
  { name: "Gram", symbol: "g" },
  { name: "Liter", symbol: "L" },
  { name: "Milliliter", symbol: "ml" },
  { name: "Pack", symbol: "pack" },
  { name: "Piece", symbol: "pcs" },
];

const defaultExpenseCategories = [
  { name: "Packaging", description: "Popcorn bags, wraps, and packaging supplies" },
  { name: "Rent", description: "Premises or stall rental expenses" },
  { name: "Transport", description: "Local logistics, fares, and delivery transport" },
  { name: "Electricity", description: "Power and utility charges" },
  { name: "Equipment", description: "Non-capitalized small equipment or minor repairs" },
  { name: "Marketing", description: "Promotional and local marketing expenses" },
  { name: "Other", description: "Other general operating expenses" },
];

async function main() {
  // 1. BusinessSettings (UGX 0 initial starting capital, Africa/Kampala, UGX)
  await prisma.businessSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      businessName: "K.E",
      currency: "UGX",
      timezone: "Africa/Kampala",
      initialStartingCapital: "0.00",
      receiptPrefix: "KE",
      receiptCounter: 0,
    },
  });

  // 2. Seed 11-account Chart of Accounts
  for (const account of chartOfAccounts) {
    await prisma.account.upsert({
      where: { code: account.code },
      update: {
        name: account.name,
        type: account.type,
        isActive: true,
      },
      create: {
        code: account.code,
        name: account.name,
        type: account.type,
        isSystem: true,
        isActive: true,
      },
    });
  }

  // 3. Seed default popcorn category
  const popcornCategory = await prisma.category.upsert({
    where: { name: "Popcorn" },
    update: { isActive: true },
    create: {
      name: "Popcorn",
      description: "Popcorn products by size and variety",
      isActive: true,
    },
  });

 
 // 4. Seed initial products (POP-SM, POP-MD, POP-LG)
  for (const item of initialProducts) {
    await prisma.product.upsert({
      where: { sku: item.sku },
      update: {},
      create: {
        sku: item.sku,
        name: item.name,
        size: item.size,
        sellingPrice: item.sellingPrice,
        categoryId: popcornCategory.id,
        isActive: true,
      },
    });
  }

  // 5. Seed reference Units of Measure and Expense Categories
  for (const unit of defaultUnits) {
    await prisma.unitOfMeasure.upsert({
      where: { symbol: unit.symbol },
      update: { name: unit.name },
      create: unit,
    });
  }

  for (const expCat of defaultExpenseCategories) {
    await prisma.expenseCategory.upsert({
      where: { name: expCat.name },
      update: { description: expCat.description, isActive: true },
      create: {
        name: expCat.name,
        description: expCat.description,
        isActive: true,
      },
    });
  }

  console.log(`Seed completed: ${chartOfAccounts.length} accounts and 3 popcorn products (POP-SM, POP-MD, POP-LG) ready.`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
