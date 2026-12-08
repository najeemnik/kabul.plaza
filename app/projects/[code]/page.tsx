import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { getPublicSettings } from "@/lib/public-settings";
import { getProjectDetail } from "@/lib/project-detail-data";
import { SiteContentProvider } from "@/lib/site-content";
import { UIProvider } from "@/lib/ui-context";
import { ProjectDetail } from "@/components/project-detail";

export const instant = false;
type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ lang?: string; unit?: string }> };
function locale(value?: string): "fa" | "en" | "ps" { return value === "en" || value === "ps" ? value : "fa"; }
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  await connection();
  const data = await getProjectDetail((await params).code);
  if (!data) return { title: "Project not found", robots: { index: false } };
  const requested = locale((await searchParams).lang);
  const localization = (await getPublicSettings()).localization;
  const lang = localization.enabledLocales.includes(requested) ? requested : localization.defaultLocale;
  const title = data.project.name[lang] || data.project.name.fa;
  const description = data.project.description?.[lang] || data.project.tagline[lang];
  const base = `/projects/${encodeURIComponent(data.slug)}`;
  const url = `${base}?lang=${lang}`;
  return { title, description, alternates: { canonical: url, languages: { ...Object.fromEntries(localization.enabledLocales.map(item => [item === "fa" ? "fa-AF" : item === "ps" ? "ps-AF" : "en", `${base}?lang=${item}`])), "x-default": `${base}?lang=${localization.defaultLocale}` } }, openGraph: { type: "website", title, description, url, locale: lang === "en" ? "en_US" : lang === "ps" ? "ps_AF" : "fa_AF", images: data.project.image === "/images/project-placeholder.svg" ? [] : [data.project.image] }, twitter: { card: "summary_large_image", title, description, images: data.project.image === "/images/project-placeholder.svg" ? [] : [data.project.image] } };
}
export default async function ProjectPage({ params, searchParams }: Props) {
  await connection();
  const code = (await params).code;
  const query = await searchParams;
  const data = await getProjectDetail(code);
  if (!data) notFound();
  if (code !== data.slug) { const params = new URLSearchParams(); if (query.lang) params.set("lang", locale(query.lang)); if (query.unit && /^[1-9]\d{0,9}$/.test(query.unit)) params.set("unit", query.unit); const search = params.toString(); permanentRedirect(`/projects/${encodeURIComponent(data.slug)}${search ? `?${search}` : ""}`); }
  return <UIProvider initialProjects={[data.project]} initialProjectId={data.project.id}><SiteContentProvider><ProjectDetail data={data} initialUnit={query.unit && /^[1-9]\d{0,9}$/.test(query.unit) ? Number(query.unit) : undefined} /></SiteContentProvider></UIProvider>;
}
