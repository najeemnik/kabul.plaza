import { connection } from "next/server";
import type { Metadata } from "next";
import { getPublicProjects } from "@/lib/public-projects";
import { VisitForm } from "@/components/visit-form";
export const instant = false;
export const metadata: Metadata = { title: "Request a visit", robots: { index: false, follow: true } };
export default async function VisitPage({ searchParams }: { searchParams: Promise<{ project?: string; unit?: string }> }) {
  await connection();
  const query = await searchParams;
  const projects = await getPublicProjects({ allowFallback: false }).catch(() => []);
  return <VisitForm projects={projects.map(p => ({ code: p.id, name: p.name }))} initialProject={query.project || ""} initialUnit={query.unit || ""} />;
}
