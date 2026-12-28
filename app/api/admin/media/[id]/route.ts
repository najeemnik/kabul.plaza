import { and, eq, ne } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import {
  deleteStoredMedia,
  isAllowedImage,
  isAllowedVideo,
  maxUploadBytes,
  storeUpload,
} from "@/lib/admin/media-storage";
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

export async function PUT(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "media:write", {
    mutation: true,
    json: false,
  });
  if (!guard.ok) return guard.response;
  const params = z
    .object({ id: z.coerce.number().int().positive() })
    .safeParse(await context.params);
  if (!params.success) return errorResponse("Invalid media", 400);

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return errorResponse("A file is required", 400);
    if (!isAllowedImage(file.type) && !isAllowedVideo(file.type)) {
      return errorResponse("Unsupported file type", 415);
    }
    if (file.size <= 0 || file.size > maxUploadBytes(file.type)) {
      return errorResponse("File size is not allowed", 413);
    }

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(media)
      .where(eq(media.id, params.data.id))
      .limit(1);
    if (!existing) return errorResponse("Media not found", 404);

    const nextKind = isAllowedImage(file.type) ? "image" : "video";
    if (nextKind !== existing.kind) {
      return errorResponse("Replacement must keep the same media type", 400);
    }

    const stored = await storeUpload(
      Buffer.from(await file.arrayBuffer()),
      file.type,
    );

    try {
      await db
        .update(media)
        .set({
          source: "upload",
          url: stored.url,
          storagePath: stored.storagePath,
          thumbnailUrl: stored.thumbnailUrl,
          originalName: sanitizeString(file.name).slice(0, 240),
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          width: stored.width,
          height: stored.height,
          updatedAt: new Date(),
        })
        .where(eq(media.id, existing.id));
    } catch (error) {
      await deleteStoredMedia(
        stored.storagePath,
        stored.thumbnailStoragePath,
      );
      throw error;
    }

    // The replacement is safely stored and referenced before the old files
    // are removed, so a failed conversion never destroys the current media.
    if (existing.source === "upload") {
      await deleteStoredMedia(
        existing.storagePath,
        thumbnailPath(existing.storagePath),
      );
    }

    await writeAuditLog({
      action: "admin.media.replace",
      outcome: "success",
      ...actor(guard.session),
      entityType: "media",
      entityId: existing.id,
      request,
      metadata: {
        projectId: existing.projectId,
        kind: existing.kind,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
      },
    });

    return okResponse({
      id: existing.id,
      url: stored.url,
      thumbnailUrl: stored.thumbnailUrl,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      width: stored.width,
      height: stored.height,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (["IMAGE_TOO_LARGE", "VIDEO_TOO_LARGE"].includes(code)) {
      return errorResponse("File is too large", 413);
    }
    if (["INVALID_IMAGE", "INVALID_VIDEO", "UNSUPPORTED_MEDIA"].includes(code)) {
      return errorResponse("File content does not match an allowed media type", 415);
    }
    return errorResponse("Unable to replace media", 500);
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