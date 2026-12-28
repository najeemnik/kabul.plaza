import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { projects as fallbackProjects, type Project, type ProjectStatus } from "@/data/projects";
import { getDb } from "@/lib/db";
import { media, projects } from "@/lib/db/schema";

const PLACEHOLDER = "/images/project-placeholder.svg";

function publicStatus(status: string): ProjectStatus {
  if (status === "presale") return "pre_sale";
  if (status === "soon") return "coming_soon";
  if (status === "completed") return "completed";
  return "active";
}

export async function getPublicProjects(): Promise<Project[]> {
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
          eq(media.kind, "image"),
        ),
      )
      .orderBy(desc(media.isCover), asc(media.sortOrder), asc(media.id));

    return rows.map((row) => {
      const images = mediaRows
        .filter((item) => item.projectId === row.id)
        .map((item) => item.url);
      const cover = mediaRows.find((item) => item.projectId === row.id && item.isCover)?.url;
      const gallery = images.length ? images : [PLACEHOLDER];
      return {
        id: row.code,
        serial: row.code,
        name: row.name,
        location: row.address,
        status: publicStatus(row.status),
        pricePerSqm: row.pricePerSqm,
        completion: row.completion,
        floors: row.floors,
        soldOutFloors: row.soldOutFloors,
        sunFacing: row.sunFacing,
        image: cover || gallery[0],
        gallery: cover ? [cover, ...gallery.filter((url) => url !== cover)] : gallery,
        map: { x: row.mapX, y: row.mapY },
        coordinates: row.latitude !== null && row.longitude !== null
          ? { latitude: row.latitude, longitude: row.longitude } : null,
        deed:
          row.deed.fa || row.deed.en || row.deed.ps
            ? row.deed
            : { fa: "قباله شرعیه", en: "Sharia Deed", ps: "شرعي قباله" },
        tagline:
          row.tagline.fa || row.tagline.en || row.tagline.ps
            ? row.tagline
            : row.description,
      } satisfies Project;
    });
  } catch {
    // Preserve the existing public website if the database has not yet been
    // migrated; all admin pages still surface configuration errors explicitly.
    return fallbackProjects;
  }
}

export async function getPublicProject(code: string): Promise<Project | null> {
  const list = await getPublicProjects();
  return list.find((project) => project.id === code) ?? null;
}