"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Prisma } from "../../../generated/prisma/client";
import {
  createSessionToken,
  getSession,
  getSessionCookieOptions,
  hashPassword,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { FormActionState } from "@/lib/form-action-state";
import {
  createUserSchema,
  deleteUserSchema,
  updateUserSchema,
} from "@/schemas";

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

async function findActiveOwner(
  tx: Prisma.TransactionClient,
  userId: string
) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, isActive: true },
  });
  return user?.role === "OWNER" && user.isActive ? user : null;
}

function knownErrorMessage(error: unknown): string | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return null;
  if (error.code === "P2002") return "That email address is already in use.";
  if (error.code === "P2034") {
    return "User data changed during this operation. Refresh and try again.";
  }
  return null;
}

export async function createUser(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (session.role !== "OWNER") {
    return { error: true, message: "Only an active owner can manage users." };
  }

  const parsed = createUserSchema.safeParse({
    name: getText(formData, "name"),
    email: getText(formData, "email"),
    password: getText(formData, "password"),
    role: getText(formData, "role"),
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Enter valid user details.",
    };
  }

  const passwordHash = hashPassword(parsed.data.password);
  try {
    const result = await prisma.$transaction(
      async (tx): Promise<FormActionState> => {
        const actor = await findActiveOwner(tx, session.userId);
        if (!actor) {
          return {
            error: true,
            message: "Only an active owner can manage users.",
          };
        }

        const user = await tx.user.create({
          data: {
            name: parsed.data.name,
            email: parsed.data.email,
            passwordHash,
            role: parsed.data.role,
          },
          select: { id: true },
        });
        await tx.auditLog.create({
          data: {
            userId: actor.id,
            action: "USER_CREATED",
            entityType: "User",
            entityId: user.id,
            details: {
              name: parsed.data.name,
              email: parsed.data.email,
              role: parsed.data.role,
            },
          },
        });
        return { error: false, message: "User created." };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
    if (result.error) return result;
  } catch (error) {
    const message = knownErrorMessage(error);
    if (message) return { error: true, message };
    throw error;
  }

  revalidatePath("/users");
  return { error: false, message: "User created." };
}

export async function updateUser(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (session.role !== "OWNER") {
    return { error: true, message: "Only an active owner can manage users." };
  }

  const parsed = updateUserSchema.safeParse({
    userId: getText(formData, "userId"),
    name: getText(formData, "name"),
    email: getText(formData, "email"),
    role: getText(formData, "role"),
    isActive: getText(formData, "isActive"),
    password: getText(formData, "password"),
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Enter valid user details.",
    };
  }

  const passwordHash = parsed.data.password
    ? hashPassword(parsed.data.password)
    : undefined;

  try {
    const result = await prisma.$transaction(
      async (tx): Promise<
        | { error: true; message: string }
        | {
            error: false;
            message: string;
            user: { id: string; name: string; email: string; role: string };
          }
      > => {
        const actor = await findActiveOwner(tx, session.userId);
        if (!actor) {
          return {
            error: true,
            message: "Only an active owner can manage users.",
          };
        }

        const target = await tx.user.findUnique({
          where: { id: parsed.data.userId },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        });
        if (!target) {
          return { error: true, message: "This user no longer exists." };
        }
        if (
          target.id === actor.id &&
          (parsed.data.role !== target.role ||
            parsed.data.isActive !== target.isActive)
        ) {
          return {
            error: true,
            message: "You cannot change your own role or active status.",
          };
        }

        const removingActiveOwner =
          target.role === "OWNER" &&
          target.isActive &&
          (parsed.data.role !== "OWNER" || !parsed.data.isActive);
        if (removingActiveOwner) {
          const activeOwners = await tx.user.count({
            where: { role: "OWNER", isActive: true },
          });
          if (activeOwners <= 1) {
            return {
              error: true,
              message: "At least one active owner must remain.",
            };
          }
        }

        const update = await tx.user.updateMany({
          where: {
            id: target.id,
            name: target.name,
            email: target.email,
            role: target.role,
            isActive: target.isActive,
          },
          data: {
            name: parsed.data.name,
            email: parsed.data.email,
            role: parsed.data.role,
            isActive: parsed.data.isActive,
            passwordHash,
          },
        });
        if (update.count !== 1) {
          return {
            error: true,
            message: "This user's details changed. Refresh and try again.",
          };
        }

        const updatedUser = await tx.user.findUniqueOrThrow({
          where: { id: target.id },
          select: { id: true, name: true, email: true, role: true },
        });
        await tx.auditLog.create({
          data: {
            userId: actor.id,
            action: "USER_UPDATED",
            entityType: "User",
            entityId: target.id,
            details: {
              previousName: target.name,
              name: parsed.data.name,
              previousEmail: target.email,
              email: parsed.data.email,
              previousRole: target.role,
              role: parsed.data.role,
              previousIsActive: target.isActive,
              isActive: parsed.data.isActive,
              passwordChanged: Boolean(passwordHash),
            },
          },
        });

        return {
          error: false,
          message: "User updated.",
          user: updatedUser,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
    if (result.error) return result;

    if (result.user.id === session.userId) {
      const cookieStore = await cookies();
      cookieStore.set(
        SESSION_COOKIE_NAME,
        createSessionToken({
          userId: result.user.id,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
        }),
        getSessionCookieOptions()
      );
    }

    revalidatePath("/users");
    return { error: false, message: result.message };
  } catch (error) {
    const message = knownErrorMessage(error);
    if (message) return { error: true, message };
    throw error;
  }
}

export async function deleteUser(
  _previousState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (session.role !== "OWNER") {
    return { error: true, message: "Only an active owner can manage users." };
  }

  const parsed = deleteUserSchema.safeParse({
    userId: getText(formData, "userId"),
  });
  if (!parsed.success) {
    return {
      error: true,
      message: parsed.error.issues[0]?.message ?? "Choose a valid user.",
    };
  }

  try {
    const result = await prisma.$transaction(
      async (tx): Promise<FormActionState> => {
        const actor = await findActiveOwner(tx, session.userId);
        if (!actor) {
          return {
            error: true,
            message: "Only an active owner can manage users.",
          };
        }

        const target = await tx.user.findUnique({
          where: { id: parsed.data.userId },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        });
        if (!target) {
          return { error: true, message: "This user no longer exists." };
        }
        if (target.id === actor.id) {
          return { error: true, message: "You cannot delete your own account." };
        }

        if (target.role === "OWNER" && target.isActive) {
          const activeOwners = await tx.user.count({
            where: { role: "OWNER", isActive: true },
          });
          if (activeOwners <= 1) {
            return {
              error: true,
              message: "At least one active owner must remain.",
            };
          }
        }

        await tx.auditLog.create({
          data: {
            userId: actor.id,
            action: "USER_DELETED",
            entityType: "User",
            entityId: target.id,
            details: {
              name: target.name,
              email: target.email,
              role: target.role,
            },
          },
        });
        await tx.user.delete({ where: { id: target.id } });
        return { error: false, message: "User deleted." };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
    if (!result.error) revalidatePath("/users");
    return result;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      return {
        error: true,
        message: "This user is linked to records that prevent deletion.",
      };
    }
    const message = knownErrorMessage(error);
    if (message) return { error: true, message };
    throw error;
  }
}
