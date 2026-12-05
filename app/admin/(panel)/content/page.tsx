import { ContentClient } from "@/components/admin/content-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function ContentPage() {
  await requireAdminPage("content:read");
  return <ContentClient />;
}