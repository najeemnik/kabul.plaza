import { Suspense } from "react";
import { ProjectsClient } from "@/components/admin/projects-client";
import { requireAdminPage } from "@/lib/admin/page-guard";

export default async function ProjectsPage() {
  await requireAdminPage("projects:read");
  return (
    <Suspense fallback={<div className="min-h-56" />}>
      <ProjectsClient />
    </Suspense>
  );
}