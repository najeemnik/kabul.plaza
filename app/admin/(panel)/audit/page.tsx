import { AuditClient } from "@/components/admin/audit-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function AuditPage() {
  await requireAdminPage("audit:read");
  return <AuditClient />;
}