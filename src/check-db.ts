import { prisma } from "./lib/prisma.js";

async function main() {
  const result = await prisma.$queryRaw`SELECT current_database(), current_user, version()`;
  console.log("Connected:", result);
}

main()
  .catch((err) => {
    console.error("Connection failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });