import { and, eq, ne } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { deleteStoredMedia } from "@/lib/admin/media-storage";
import { MediaPatchSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { media, projects } from "@/lib/db/schema";
import { errorResponse, okResponse, parseJsonBody, sanitizeString } from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

function thumbnailPath(storagePath: string | null): string | null {
  return storagePath?.replace(/\.webp$/, ".thumb.webp") ?? null;
}

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "media:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const params = z.object({ id: z.coerce.number().int().positive() }).safeParse(await context.params);
  if (!params.success) return errorResponse("Invalid media", 400);

  const body = await parseJsonBody(request, 20_000);
  if (!body.ok) return body.response;
  const parsed = MediaPatchSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);

  try {
    const db = await getDb();
    const [existing] = await db.select().from(media).where(eq(media.id, params.data.id)).limit(1);
    if (!existing) return errorResponse("Media not found", 404);

    const data = parsed.data;
    const projectId = data.projectId !== undefined ? data.projectId : existing.projectId;
    if (projectId) {
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.id, projectId))
        .limit(1);
      if (!project) return errorResponse("Project not found", 404);
    }
    if (data.isCover && !projectId) {
      return errorResponse("A project is required before selecting a cover", 400);
    }
    if (data.isCover && existing.kind !== "image") {
      return errorResponse("Only an image can be the project cover", 400);
    }

    const alt = data.alt
      ? {
          fa: sanitizeString(data.alt.fa),
          en: sanitizeString(data.alt.en),
          ps: sanitizeString(data.alt.ps),
        }
      : existing.alt;

    await db.transaction(async (tx) => {
      if (data.isCover && projectId) {
        await tx
          .update(media)
          .set({ isCover: false, updatedAt: new Date() })
          .where(and(eq(media.projectId, projectId), ne(media.id, existing.id)));
      }
      await tx
        .update(media)
        .set({
          projectId,
          alt,
          sortOrder: data.sortOrder ?? existing.sortOrder,
          isCover:
            data.isCover ??
            (projectId !== existing.projectId ? false : existing.isCover),
          updatedAt: new Date(),
        })
        .where(eq(media.id, existing.id));
    });

    await writeAuditLog({
      action: data.isCover ? "admin.media.cover" : "admin.media.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: "media",
      entityId: existing.id,
      request,
      metadata: { projectId },
    });
    return okResponse({ updated: true });
  } catch {
    return errorResponse("Unable to update media", 500);
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "media:delete", { mutation: true });
  if (!guard.ok) return guard.response;
  const params = z.object({ id: z.coerce.number().int().positive() }).safeParse(await context.params);
  if (!params.success) return errorResponse("Invalid media", 400);

  try {
    const db = await getDb();
    const [existing] = await db.select().from(media).where(eq(media.id, params.data.id)).limit(1);
    if (!existing) return errorResponse("Media not found", 404);

    await db.delete(media).where(eq(media.id, existing.id));
    if (existing.source === "upload") {
      await deleteStoredMedia(existing.storagePath, thumbnailPath(existing.storagePath));
    }
    await writeAuditLog({
      action: "admin.media.delete",
      outcome: "success",
      ...actor(guard.session),
      entityType: "media",
      entityId: existing.id,
      request,
      metadata: { projectId: existing.projectId, kind: existing.kind },
    });
    return okResponse({ deleted: true });
  } catch {
    return errorResponse("Unable to delete media", 500);
  }
}