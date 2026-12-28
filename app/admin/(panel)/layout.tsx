import type { ReactNode } from "react";
import { AdminProvider } from "@/components/admin/admin-provider";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminPage } from "@/lib/admin/page-guard";

export const instant = false;

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const session = await requireAdminPage();
  return (
    <AdminProvider
      user={{
        id: session.userId,
        email: session.email,
        name: session.name,
        role: session.role,
      }}
    >
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}