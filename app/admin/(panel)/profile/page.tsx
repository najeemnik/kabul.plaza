import { ProfileClient } from "@/components/admin/profile-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function ProfilePage() {
  await requireAdminPage("profile:write");
  return <ProfileClient />;
}