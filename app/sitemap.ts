import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublicSettings } from "@/lib/public-settings";
import { getPublicProjects } from "@/lib/public-projects";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base: MetadataRoute.Sitemap = [
    { url: "https://kabulplaza.com", changeFrequency: "weekly", priority: 1 },
    { url: "https://kabulplaza.com/about", changeFrequency: "monthly", priority: 0.7 },
  ];
  try {
    const [projects, settings] = await Promise.all([getPublicProjects({ allowFallback: false }), getPublicSettings()]);
    return [...base, ...projects.map(project => ({ url: `https://kabulplaza.com/projects/${encodeURIComponent(project.slug || project.id)}?lang=${settings.localization.defaultLocale}`, changeFrequency: "weekly" as const, priority: 0.8 }))];
  } catch { return base; }
}
