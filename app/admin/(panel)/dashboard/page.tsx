import { requireAdminPage } from "@/lib/admin/page-guard";
import { DashboardClient } from "@/components/admin/dashboard-client";

export default async function DashboardPage() {
  await requireAdminPage("dashboard:view");
  return <DashboardClient />;
}