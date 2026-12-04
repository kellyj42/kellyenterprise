import "dotenv/config";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/auth";

async function main() {
  const email = (process.env.OWNER_EMAIL || "owner@ke.local").trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  const name = process.env.OWNER_NAME || "K.E Owner";

  if (!password || password.length < 8) {
    throw new Error("Set OWNER_PASSWORD (at least 8 characters) in the environment");
  }

  const passwordHash = hashPassword(password);

  const owner = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      role: "OWNER",
      isActive: true,
    },
    create: {
      email,
      name,
      passwordHash,
      role: "OWNER",
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
    },
  });

  console.log("Owner account ready:", owner);
}

main()
  .catch((err) => {
    console.error("Failed to create owner account:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });