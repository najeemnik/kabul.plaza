import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { projects as fallbackProjects, type Project, type ProjectStatus } from "@/data/projects";
import { mediaCategories, type GalleryMedia } from "@/lib/gallery-types";
import { getDb } from "@/lib/db";
import { media, projects } from "@/lib/db/schema";

const PLACEHOLDER = "/images/project-placeholder.svg";

function publicStatus(status: string): ProjectStatus {
  if (status === "presale") return "pre_sale";
  if (status === "soon") return "coming_soon";
  if (status === "completed") return "completed";
  return "active";
}

export async function getPublicProjects(options: { allowFallback?: boolean } = {}): Promise<Project[]> {
  try {
    const db = await getDb();
    const rows = await db
      .select()
      .from(projects)
      .where(and(eq(projects.published, true), isNull(projects.archivedAt)))
      .orderBy(asc(projects.sortOrder), asc(projects.id));
    if (rows.length === 0) return [];

    const mediaRows = await db
      .select()
      .from(media)
      .where(
        and(
          inArray(
            media.projectId,
            rows.map((row) => row.id),
          ),
          eq(media.source, "upload"),
          eq(media.approved, true),
        ),
      )
      .orderBy(desc(media.isCover), asc(media.sortOrder), asc(media.id));

    return rows.map((row) => {
      const projectMedia = mediaRows.filter(item => item.projectId === row.id);
      const validImage = (url: string) => /^\/api\/media\/file\/images\/[a-f0-9-]+\.webp$/.test(url);
      const validVideo = (url: string) => /^\/api\/media\/file\/videos\/[a-f0-9-]+\.(mp4|webm)$/.test(url);
      const galleryMedia: GalleryMedia[] = [...projectMedia].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id).flatMap(item => {
        if ((item.kind !== "image" || !validImage(item.url)) && (item.kind !== "video" || !validVideo(item.url))) return [];
        const poster = item.posterMediaId ? projectMedia.find(candidate => candidate.id === item.posterMediaId && candidate.kind === "image" && validImage(candidate.url)) : undefined;
        return [{ id: item.id, kind: item.kind as "image" | "video", url: item.url, thumbnailUrl: item.kind === "image" && item.thumbnailUrl && /^\/api\/media\/file\/images\/[a-f0-9-]+\.thumb\.webp$/.test(item.thumbnailUrl) ? item.thumbnailUrl : null, posterUrl: poster?.thumbnailUrl || poster?.url || null, posterCredit: poster?.credit || "", category: mediaCategories.find(category => category === item.category) ?? "other", alt: item.alt, credit: item.credit, width: item.width, height: item.height }];
      });
      const images = projectMedia.filter(item => item.kind === "image" && validImage(item.url)).map(item => item.url);
      const cover = projectMedia.find(item => item.kind === "image" && item.isCover && validImage(item.url))?.url;
      const gallery = images.length ? images : [PLACEHOLDER];
      return {
        id: row.code,
        serial: row.code,
        slug: row.slug,
        name: row.name,
        location: row.address,
        district: row.district,
        status: publicStatus(row.status),
        pricePerSqm: row.pricePerSqm,
        completion: row.completion,
        floors: row.floors,
        soldOutFloors: row.soldOutFloors,
        sunFacing: row.sunFacing,
        image: cover || gallery[0],
        media: galleryMedia,
        gallery: cover ? [cover, ...gallery.filter((url) => url !== cover)] : gallery,
        coordinates: row.locationVerified && row.latitude !== null && row.longitude !== null && Number.isFinite(row.latitude) && Number.isFinite(row.longitude) && Math.abs(row.latitude) <= 90 && Math.abs(row.longitude) <= 180 ? { latitude: row.latitude, longitude: row.longitude } : null,
        deed: row.deed,
        description: row.description,
        tagline:
          row.tagline.fa || row.tagline.en || row.tagline.ps
            ? row.tagline
            : row.description,
      } satisfies Project;
    });
  } catch (error) {
    if (options.allowFallback !== true) throw error;
    // Opt-in compatibility only; public routes must never silently present sample records.
    return fallbackProjects;
  }
}

export async function getPublicProject(code: string, options: { allowFallback?: boolean } = {}): Promise<Project | null> {
  const list = await getPublicProjects(options);
  return list.find((project) => project.id === code) ?? null;
}