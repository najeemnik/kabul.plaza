import { and, asc, desc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import {
  isAllowedImage,
  isAllowedVideo,
  maxUploadBytes,
  storeUpload,
} from "@/lib/admin/media-storage";
import { MediaLinkSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { media, projects } from "@/lib/db/schema";
import {
  errorResponse,
  isJsonRequest,
  okResponse,
  parseJsonBody,
  readLimitedBody,
  sanitizeString,
} from "@/lib/security";

const QuerySchema = z.object({
  projectId: z.coerce.number().int().positive().optional(),
  kind: z.enum(["image", "video"]).optional(),
});

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "media:read");
  if (!guard.ok) return guard.response;
  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return errorResponse("Invalid filters", 400);

  try {
    const db = await getDb();
    const conditions = [];
    if (parsed.data.projectId) conditions.push(eq(media.projectId, parsed.data.projectId));
    if (parsed.data.kind) conditions.push(eq(media.kind, parsed.data.kind));
    const rows = await db
      .select()
      .from(media)
      .where(and(...conditions))
      .orderBy(asc(media.sortOrder), desc(media.createdAt))
      .limit(500);
    return okResponse({ media: rows });
  } catch {
    return errorResponse("Unable to load media", 500);
  }
}

export async function POST(request: NextRequest) {
  // Link creation uses JSON; file upload uses multipart/form-data.
  if (isJsonRequest(request)) {
    const guard = await guardApi(request, "media:write", { mutation: true });
    if (!guard.ok) return guard.response;
    const body = await parseJsonBody(request, 20_000);
    if (!body.ok) return body.response;
    const parsed = MediaLinkSchema.safeParse(body.data);
    if (!parsed.success) return errorResponse("Validation failed", 400);

    try {
      const db = await getDb();
      if (parsed.data.projectId) {
        const [project] = await db
          .select({ id: projects.id })
          .from(projects)
          .where(eq(projects.id, parsed.data.projectId))
          .limit(1);
        if (!project) return errorResponse("Project not found", 404);
      }
      const [created] = await db
        .insert(media)
        .values({
          projectId: parsed.data.projectId ?? null,
          kind: "video",
          source: "link",
          url: parsed.data.url,
          alt: parsed.data.alt,
          approved: parsed.data.approved,
          createdBy: guard.session.userId,
        })
        .returning({ id: media.id });
      await writeAuditLog({
        action: "admin.media.link_create",
        outcome: "success",
        ...actor(guard.session),
        entityType: "media",
        entityId: created?.id ?? null,
        request,
        metadata: { kind: "video", projectId: parsed.data.projectId ?? null },
      });
      return okResponse({ id: created?.id }, 201);
    } catch {
      return errorResponse("Unable to save video link", 500);
    }
  }

  const guard = await guardApi(request, "media:write", {
    mutation: true,
    json: false,
  });
  if (!guard.ok) return guard.response;

  try {
    const contentType = request.headers.get("content-type") || "";
    if (!/^multipart\/form-data\s*;/i.test(contentType)) return errorResponse("Content-Type must be multipart/form-data", 415);
    const body = await readLimitedBody(request, 82 * 1024 * 1024);
    if (!body.ok) return body.response;
    let form: FormData;
    try { form = await new Response(body.data, { headers: { "Content-Type": contentType } }).formData(); }
    catch { return errorResponse("Malformed multipart body", 400); }
    const file = form.get("file");
    if (!(file instanceof File)) return errorResponse("A file is required", 400);

    const approval = form.get("approved");
    if (approval !== null && approval !== "true" && approval !== "false") return errorResponse("Invalid approval", 400);
    const projectValue = form.get("projectId");
    const parsedProject = z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .pipe(z.number().int().positive())
      .nullable()
      .safeParse(projectValue ? String(projectValue) : null);
    if (!parsedProject.success) return errorResponse("Invalid project", 400);

    if (!isAllowedImage(file.type) && !isAllowedVideo(file.type)) {
      return errorResponse("Unsupported file type", 415);
    }
    if (file.size <= 0 || file.size > maxUploadBytes(file.type)) {
      return errorResponse("File size is not allowed", 413);
    }

    const db = await getDb();
    if (parsedProject.data) {
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.id, parsedProject.data))
        .limit(1);
      if (!project) return errorResponse("Project not found", 404);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const stored = await storeUpload(buffer, file.type);
    const altRaw = form.get("alt");
    let alt = { fa: "", en: "", ps: "" };
    if (typeof altRaw === "string" && altRaw.length <= 2000) {
      try {
        const parsedAlt = z
          .object({
            fa: z.string().max(240),
            en: z.string().max(240),
            ps: z.string().max(240),
          })
          .safeParse(JSON.parse(altRaw));
        if (parsedAlt.success) {
          alt = {
            fa: sanitizeString(parsedAlt.data.fa),
            en: sanitizeString(parsedAlt.data.en),
            ps: sanitizeString(parsedAlt.data.ps),
          };
        }
      } catch {
        // Invalid optional alt metadata is ignored; the file itself is validated.
      }
    }

    const [created] = await db
      .insert(media)
      .values({
        projectId: parsedProject.data,
        kind: isAllowedImage(file.type) ? "image" : "video",
        source: "upload",
        url: stored.url,
        storagePath: stored.storagePath,
        thumbnailUrl: stored.thumbnailUrl,
        originalName: sanitizeString(file.name).slice(0, 240),
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        width: stored.width,
        height: stored.height,
        alt,
        approved: approval === "true",
        createdBy: guard.session.userId,
      })
      .returning({ id: media.id });

    await writeAuditLog({
      action: "admin.media.upload",
      outcome: "success",
      ...actor(guard.session),
      entityType: "media",
      entityId: created?.id ?? null,
      request,
      metadata: {
        kind: isAllowedImage(file.type) ? "image" : "video",
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        projectId: parsedProject.data,
        approved: approval === "true",
      },
    });
    return okResponse({ id: created?.id, url: stored.url, thumbnailUrl: stored.thumbnailUrl }, 201);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (["IMAGE_TOO_LARGE", "VIDEO_TOO_LARGE"].includes(code)) {
      return errorResponse("File is too large", 413);
    }
    if (["INVALID_IMAGE", "INVALID_VIDEO", "UNSUPPORTED_MEDIA"].includes(code)) {
      return errorResponse("File content does not match an allowed media type", 415);
    }
    return errorResponse("Unable to store media", 500);
  }
}