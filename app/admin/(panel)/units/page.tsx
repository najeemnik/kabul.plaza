import { Suspense } from "react";
import { UnitsClient } from "@/components/admin/units-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function UnitsPage() {
  await requireAdminPage("units:read");
  return (
    <Suspense fallback={<div className="min-h-56" />}>
      <UnitsClient />
    </Suspense>
  );
}