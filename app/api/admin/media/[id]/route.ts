import { and, eq, ne } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { deleteStoredMedia } from "@/lib/admin/media-storage";
import { MediaPatchSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { media, projects, unitMedia } from "@/lib/db/schema";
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

    const updated = await db.transaction(async (tx) => {
      const [locked] = await tx.select().from(media).where(eq(media.id, existing.id)).for("update");
      if (!locked) throw new Error("MEDIA_NOT_FOUND");
      const projectId = data.projectId !== undefined ? data.projectId : locked.projectId;
      const alt = data.alt ? { fa: sanitizeString(data.alt.fa), en: sanitizeString(data.alt.en), ps: sanitizeString(data.alt.ps) } : locked.alt;
      if (data.isCover && !projectId) throw new Error("INVALID_COVER");
      if (projectId !== locked.projectId) {
        const [posterUse] = await tx.select({ id: media.id }).from(media).where(eq(media.posterMediaId, locked.id)).limit(1);
        if (posterUse) throw new Error("POSTER_IN_USE");
        const [attachment] = await tx.select({ id: unitMedia.id }).from(unitMedia).where(eq(unitMedia.mediaId, existing.id)).limit(1);
        if (attachment) throw new Error("MEDIA_ATTACHED");
      }
      const posterId = data.posterMediaId !== undefined ? data.posterMediaId : (projectId !== locked.projectId ? null : locked.posterMediaId);
      if (posterId) {
        if (locked.kind !== "video" || !projectId || posterId === locked.id) throw new Error("INVALID_POSTER");
        const [poster] = await tx.select().from(media).where(eq(media.id, posterId)).for("update");
        if (!poster || poster.kind !== "image" || poster.source !== "upload" || poster.projectId !== projectId) throw new Error("INVALID_POSTER");
      }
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
          category: data.category ?? locked.category,
          credit: data.credit !== undefined ? sanitizeString(data.credit) : locked.credit,
          posterMediaId: posterId,
          approved: data.approved ?? locked.approved,
          sortOrder: data.sortOrder ?? locked.sortOrder,
          isCover:
            data.isCover ??
            (projectId !== locked.projectId ? false : locked.isCover),
          updatedAt: new Date(),
        })
        .where(eq(media.id, existing.id));
      return { projectId, category: data.category ?? locked.category, approved: data.approved ?? locked.approved, posterMediaId: posterId };
    });

    await writeAuditLog({
      action: data.isCover ? "admin.media.cover" : "admin.media.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: "media",
      entityId: existing.id,
      request,
      metadata: { ...updated, creditChanged: data.credit !== undefined },
    });
    return okResponse({ updated: true });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_COVER") return errorResponse("A project is required before selecting a cover", 400);
    if (error instanceof Error && error.message === "INVALID_POSTER") return errorResponse("Poster must be an uploaded image of the same project", 400);
    if (error instanceof Error && error.message === "POSTER_IN_USE") return errorResponse("Remove this image from video posters before changing project", 409);
    if (error instanceof Error && error.message === "MEDIA_ATTACHED") return errorResponse("Detach media from units before changing project", 409);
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

    const [attached] = await db.select({ id: unitMedia.id }).from(unitMedia).where(eq(unitMedia.mediaId, existing.id)).limit(1);
    if (attached) return errorResponse("Detach media from units before deleting", 409);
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
  } catch (error) {
    if (error instanceof Error && /foreign key/i.test(error.message)) return errorResponse("Detach media from units before deleting", 409);
    return errorResponse("Unable to delete media", 500);
  }
}