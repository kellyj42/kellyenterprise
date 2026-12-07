import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { UserManagement } from "@/components/users/user-management";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default function UsersPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Users
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          View user accounts and manage their roles.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading users...</p>}>
        <UsersData />
      </Suspense>
    </div>
  );
}

async function UsersData() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");

  const actor = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true, isActive: true },
  });
  if (!actor?.isActive || actor.role !== "OWNER") {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-amber-200 bg-amber-50 p-6"
      >
        <h2 className="font-bold text-amber-900">Owner access required</h2>
        <p className="mt-2 text-sm text-amber-800">
          User management is available only to active owner accounts. Ask an
          active owner to assign the OWNER role to your account.
        </p>
      </div>
    );
  }

  const users = await prisma.user.findMany({
    orderBy: [{ name: "asc" }, { email: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  return <UserManagement users={users} currentUserId={actor.id} />;
}
