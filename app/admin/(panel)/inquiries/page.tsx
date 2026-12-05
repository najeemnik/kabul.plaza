import { InquiriesClient } from "@/components/admin/inquiries-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function InquiriesPage() {
  await requireAdminPage("inquiries:read");
  return <InquiriesClient />;
}