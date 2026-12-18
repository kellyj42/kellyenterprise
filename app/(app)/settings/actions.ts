"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import type { FormActionState } from "@/lib/form-action-state";

const SETTING_KEYS = [
  "cashPaymentsEnabled",
  "bankTransferPaymentsEnabled",
  "mtnMobileMoneyPaymentsEnabled",
  "airtelMoneyPaymentsEnabled",
  "monitorEnabled",
] as const;

type SettingKey = (typeof SETTING_KEYS)[number];
const SETTING_LABELS: Record<SettingKey, string> = {
  cashPaymentsEnabled: "Cash payments",
  bankTransferPaymentsEnabled: "Bank Transfer payments",
  mtnMobileMoneyPaymentsEnabled: "MTN Mobile Money payments",
  airtelMoneyPaymentsEnabled: "Airtel Money payments",
  monitorEnabled: "K.E. Monitor",
};

function isSettingKey(value: unknown): value is SettingKey {
  return (
    typeof value === "string" &&
    SETTING_KEYS.some((settingKey) => settingKey === value)
  );
}

export async function updateSystemSetting(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await getSession();
  if (!session) redirect("/login");

  const owner = await prisma.user.findFirst({
    where: { id: session.userId, role: "OWNER", isActive: true },
    select: { id: true },
  });
  if (!owner) {
    return {
      error: true,
      message: "Only an active owner can change system settings.",
    };
  }

  const setting = formData.get("setting");
  const enabled = formData.get("enabled");
  if (
    !isSettingKey(setting) ||
    (enabled !== "true" && enabled !== "false")
  ) {
    return { error: true, message: "Invalid system setting." };
  }

  if (setting !== "monitorEnabled") {
    const openCashSession = await prisma.cashSession.findFirst({
      where: { status: "OPEN" },
      select: { id: true },
    });
    if (openCashSession) {
      return {
        error: true,
        message:
          "Payment methods can only be changed when no cash session is open.",
      };
    }
  }

  const value = enabled === "true";
  await prisma.$transaction(async (tx) => {
    switch (setting) {
      case "cashPaymentsEnabled":
        await tx.businessSettings.update({
        where: { id: "default" },
        data: { cashPaymentsEnabled: value },
      });
      break;
      case "bankTransferPaymentsEnabled":
        await tx.businessSettings.update({
        where: { id: "default" },
        data: { bankTransferPaymentsEnabled: value },
      });
      break;
      case "mtnMobileMoneyPaymentsEnabled":
        await tx.businessSettings.update({
        where: { id: "default" },
        data: { mtnMobileMoneyPaymentsEnabled: value },
      });
      break;
      case "airtelMoneyPaymentsEnabled":
        await tx.businessSettings.update({
        where: { id: "default" },
        data: { airtelMoneyPaymentsEnabled: value },
      });
      break;
      case "monitorEnabled":
        await tx.businessSettings.update({
        where: { id: "default" },
        data: { monitorEnabled: value },
      });
      break;
    }
    await writeAuditLog(tx, { userId: session.userId, action: "SYSTEM_SETTING_UPDATED", entityType: "BusinessSettings", entityId: "default", details: { setting, enabled: value } });
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/pos");
  revalidatePath("/purchases");
  revalidatePath("/expenses");
  return {
    error: false,
    message: `${SETTING_LABELS[setting]} ${value ? "enabled" : "disabled"}.`,
  };
}
