import { notFound, redirect } from "next/navigation";
import { requireRole } from "./auth";

export async function requireAdmin() {
  const guard = await requireRole(["ADMIN"]);
  if (guard.status === 401) redirect("/staff/login");
  if (!guard.ok) notFound();
  return guard.user;
}
