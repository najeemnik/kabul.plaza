import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth";
import { canAccessAdmin, hasPermission, type Permission } from "@/lib/rbac";

export async function requireAdminPage(permission?: Permission) {
  const session = await getServerAdminSession();
  if (!session) redirect("/admin/login");
  if (!canAccessAdmin(session.role)) redirect("/admin/login?error=forbidden");
  if (permission && !hasPermission(session.role, permission)) {
    redirect("/admin/forbidden");
  }
  return session;
}

export function adminLanding(role: string): string {
  return hasPermission(role, "dashboard:view")
    ? "/admin/dashboard"
    : "/admin/reports";
}