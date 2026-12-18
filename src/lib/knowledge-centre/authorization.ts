import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";

export async function requireKnowledgeOwner() {
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "OWNER") notFound();
  return session;
}
