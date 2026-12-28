import { ReportsClient } from "@/components/admin/reports-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function ReportsPage() {
  await requireAdminPage("reports:view");
  return <ReportsClient />;
}