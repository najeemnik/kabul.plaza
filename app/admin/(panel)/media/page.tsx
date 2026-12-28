import { Suspense } from "react";
import { MediaClient } from "@/components/admin/media-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function MediaPage() {
  await requireAdminPage("media:read");
  return (
    <Suspense fallback={<div className="min-h-56" />}>
      <MediaClient />
    </Suspense>
  );
}