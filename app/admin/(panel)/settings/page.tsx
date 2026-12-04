import { ProfileClient } from "@/components/admin/profile-client";
import { SettingsClient } from "@/components/admin/settings-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function SettingsPage() {
  await requireAdminPage("settings:read");
  return (
    <>
      <SettingsClient />
      <ProfileClient embedded />
    </>
  );
}