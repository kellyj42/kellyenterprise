import type { Prisma } from "../../generated/prisma/client";

export async function writeAuditLog(
  tx: Prisma.TransactionClient,
  input: {
    userId: string | null;
    action: string;
    entityType: string;
    entityId?: string;
    details?: Prisma.InputJsonObject;
  }
) {
  await tx.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? "unassigned",
      details: input.details,
    },
  });
}
