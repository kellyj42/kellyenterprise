import { connection } from "next/server";
import { redirect } from "next/navigation";
import { SettingsManager } from "@/components/settings/settings-manager";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SYSTEM_SETTINGS_SELECT } from "@/lib/settings/system-settings";

export const instant = false;

export default async function SettingsPage() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");

  const owner = await prisma.user.findFirst({
    where: { id: session.userId, role: "OWNER", isActive: true },
    select: { id: true },
  });
  if (!owner) redirect("/dashboard");

  const settings = await prisma.businessSettings.findUniqueOrThrow({
    where: { id: "default" },
    select: SYSTEM_SETTINGS_SELECT,
  });
  const openCashSession = await prisma.cashSession.findFirst({
    where: { status: "OPEN" },
    select: { id: true },
  });

  return (
    <SettingsManager
      settings={settings}
      hasOpenSession={Boolean(openCashSession)}
    />
  );
}
