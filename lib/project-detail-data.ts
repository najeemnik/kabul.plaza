import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { media, projects } from "@/lib/db/schema";
import { getPublicProject } from "@/lib/public-projects";

/** Only explicitly public data leaves the server. Code lookup preserves old URLs. */
export async function getProjectDetail(identifier: string) {
  if (!/^[a-zA-Z0-9-]{1,120}$/.test(identifier)) return null;
  const db = await getDb();
  const [bySlug] = await db.select().from(projects).where(and(eq(projects.slug, identifier), eq(projects.published, true), isNull(projects.archivedAt))).limit(1);
  const [row] = bySlug ? [bySlug] : await db.select().from(projects).where(and(eq(projects.code, identifier), eq(projects.published, true), isNull(projects.archivedAt))).limit(1);
  if (!row) return null;
  const project = await getPublicProject(row.code, { allowFallback: false });
  if (!project) return null;
  const videos = await db.select({ url: media.url, source: media.source }).from(media)
    .where(and(eq(media.projectId, row.id), eq(media.kind, "video"), eq(media.approved, true))).orderBy(asc(media.sortOrder), desc(media.createdAt));
  return {
    project, projectId: row.id, slug: row.slug, basementFloors: row.basementFloors, features: row.features,
    coordinates: project.coordinates ?? null,
    videos: videos.filter(video => video.source === "upload" && /^\/api\/media\/file\/videos\/[a-f0-9-]+\.(mp4|webm)$/.test(video.url)).map(video => video.url),
    videoLinks: [...new Set(videos.filter(video => video.source === "link").map(video => video.url))].filter(url => { try { const parsed = new URL(url); return parsed.protocol === "https:" && !parsed.username && !parsed.password; } catch { return false; } }),
  };
}
export type ProjectDetailData = NonNullable<Awaited<ReturnType<typeof getProjectDetail>>>;
