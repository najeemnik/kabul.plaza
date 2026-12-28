import { UsersClient } from "@/components/admin/users-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function UsersPage() {
  await requireAdminPage("users:read");
  return <UsersClient />;
}