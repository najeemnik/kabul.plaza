import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth";
import { adminLanding } from "@/lib/admin/page-guard";

export const instant = false;

export default async function AdminIndexPage() {
  const session = await getServerAdminSession();
  if (!session) redirect("/admin/login");
  redirect(adminLanding(session.role));
}