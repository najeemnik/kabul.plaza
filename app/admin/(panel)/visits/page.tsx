import { requireAdminPage } from "@/lib/admin/page-guard";
import { VisitsClient } from "@/components/admin/visits-client";
export default async function VisitsPage() { await requireAdminPage("inquiries:read"); return <VisitsClient />; }
