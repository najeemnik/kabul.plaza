import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { hasPermission, type Permission } from "@/lib/rbac";
import { projectValues } from "@/lib/admin/project-utils";
import { ProjectInputSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { media, projects, units } from "@/lib/db/schema";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/security";

const ParamsSchema = z.object({ id: z.coerce.number().int().positive() });
const ActionSchema = z.object({
  action: z.enum(["publish", "unpublish", "archive", "restore"]),
});

type Context = { params: Promise<{ id: string }> };

async function parseId(context: Context) {
  const parsed = ParamsSchema.safeParse(await context.params);
  return parsed.success ? parsed.data.id : null;
}

export async function GET(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "projects:read");
  if (!guard.ok) return guard.response;
  const id = await parseId(context);
  if (!id) return errorResponse("Invalid project", 400);

  try {
    const db = await getDb();
    const [project] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    if (!project) return errorResponse("Project not found", 404);

    const [projectMedia, projectUnits] = await Promise.all([
      hasPermission(guard.session.role, "media:read")
        ? db.select().from(media).where(eq(media.projectId, id)).orderBy(media.sortOrder)
        : Promise.resolve([]),
      hasPermission(guard.session.role, "units:read")
        ? db.select().from(units).where(eq(units.projectId, id)).orderBy(units.floor, units.code)
        : Promise.resolve([]),
    ]);

    return okResponse({ project, media: projectMedia, units: projectUnits });
  } catch {
    return errorResponse("Unable to load project", 500);
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "projects:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const id = await parseId(context);
  if (!id) return errorResponse("Invalid project", 400);

  const body = await parseJsonBody(request, 90_000);
  if (!body.ok) return body.response;

  try {
    const db = await getDb();
    const [existing] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    if (!existing) return errorResponse("Project not found", 404);

    const action = ActionSchema.safeParse(body.data);
    if (action.success) {
      const required: Permission =
        action.data.action === "publish" || action.data.action === "unpublish"
          ? "projects:publish"
          : "projects:archive";
      if (!hasPermission(guard.session.role, required)) {
        return errorResponse("Permission denied", 403);
      }
      const update =
        action.data.action === "publish"
          ? { published: true, archivedAt: null, updatedAt: new Date() }
          : action.data.action === "unpublish"
            ? { published: false, updatedAt: new Date() }
            : action.data.action === "archive"
              ? { archivedAt: new Date(), published: false, updatedAt: new Date() }
              : { archivedAt: null, updatedAt: new Date() };
      await db.update(projects).set(update).where(eq(projects.id, id));
      await writeAuditLog({
        action: `admin.project.${action.data.action}`,
        outcome: "success",
        ...actor(guard.session),
        entityType: "project",
        entityId: id,
        request,
      });
      return okResponse({ updated: true, action: action.data.action });
    }

    const parsed = ProjectInputSchema.safeParse(body.data);
    if (!parsed.success) {
      return errorResponse("Validation failed", 400, {
        fields: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const values = projectValues(parsed.data, existing.slug);
    await db.update(projects).set(values).where(eq(projects.id, id));
    await writeAuditLog({
      action: "admin.project.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: "project",
      entityId: id,
      request,
      metadata: { code: values.code, status: values.status },
    });
    return okResponse({ updated: true, id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|duplicate/i.test(message)) {
      return errorResponse("Project code or slug already exists", 409);
    }
    return errorResponse("Unable to update project", 500);
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "projects:delete", { mutation: true });
  if (!guard.ok) return guard.response;
  const id = await parseId(context);
  if (!id) return errorResponse("Invalid project", 400);

  try {
    const db = await getDb();
    const [existing] = await db
      .select({ id: projects.id, code: projects.code })
      .from(projects)
      .where(eq(projects.id, id))
      .limit(1);
    if (!existing) return errorResponse("Project not found", 404);

    await db.delete(projects).where(eq(projects.id, id));
    await writeAuditLog({
      action: "admin.project.delete",
      outcome: "success",
      ...actor(guard.session),
      entityType: "project",
      entityId: id,
      request,
      metadata: { code: existing.code },
    });
    return okResponse({ deleted: true });
  } catch {
    return errorResponse("Unable to delete project", 500);
  }
}