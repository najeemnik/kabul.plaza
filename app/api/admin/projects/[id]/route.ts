import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { hasPermission, type Permission } from "@/lib/rbac";
import { projectValues } from "@/lib/admin/project-utils";
import { ProjectInputSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { media, pricingPolicyEvents, projects, units } from "@/lib/db/schema";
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
      db.select().from(media).where(eq(media.projectId, id)).orderBy(media.sortOrder),
      db.select().from(units).where(eq(units.projectId, id)).orderBy(units.floor, units.code),
    ]);

    // Project read access alone must not expose internal notes or sale prices.
    const visibleUnits = hasPermission(guard.session.role, "units:read")
      ? projectUnits
      : projectUnits.map(({ id, projectId, code, floor, areaSqm, bedrooms, status }) => ({ id, projectId, code, floor, areaSqm, bedrooms, status }));
    return okResponse({ project, media: projectMedia, units: visibleUnits });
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

    const change = await db.transaction(async tx => {
      const [locked] = await tx.select().from(projects).where(eq(projects.id, id)).for("update");
      if (!locked) throw new Error("PROJECT_NOT_FOUND");
      if (parsed.data.slug && parsed.data.slug !== locked.slug) throw new Error("SLUG_IMMUTABLE");
      const locationChanged = locked.latitude !== (parsed.data.latitude ?? null) || locked.longitude !== (parsed.data.longitude ?? null);
      if (locationChanged && parsed.data.locationVerified && !parsed.data.confirmLocationChange) throw new Error("LOCATION_CONFIRMATION_REQUIRED");
      const values = projectValues(parsed.data, locked.slug, locked.features, locked.district);
      await tx.update(projects).set(values).where(eq(projects.id, id));
      if (locked.pricePerSqm !== values.pricePerSqm) {
        await tx.insert(pricingPolicyEvents).values({ projectId: id, actorId: guard.session.userId, previous: { basePricePerSqm: locked.pricePerSqm }, next: { basePricePerSqm: values.pricePerSqm } });
      }
      return { values, locationChanged, previousLocation: { latitude: locked.latitude, longitude: locked.longitude, verified: locked.locationVerified } };
    });
    await writeAuditLog({
      action: "admin.project.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: "project",
      entityId: id,
      request,
      metadata: { code: change.values.code, status: change.values.status, locationChanged: change.locationChanged, previousLocation: change.previousLocation, location: { latitude: change.values.latitude, longitude: change.values.longitude, verified: change.values.locationVerified } },
    });
    return okResponse({ updated: true, id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "LOCATION_CONFIRMATION_REQUIRED") return errorResponse("Confirm the changed coordinates before verifying the location", 409);
    if (message === "SLUG_IMMUTABLE") return errorResponse("Project slug cannot be changed", 409);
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
    const existing = await db.transaction(async tx => {
      const [project] = await tx.select({ id: projects.id, code: projects.code }).from(projects).where(eq(projects.id, id)).for("update");
      if (!project) return null;
      const [unit] = await tx.select({ id: units.id }).from(units).where(eq(units.projectId, id)).limit(1);
      if (unit) throw new Error("PROJECT_HAS_UNITS");
      await tx.delete(projects).where(eq(projects.id, id));
      return project;
    });
    if (!existing) return errorResponse("Project not found", 404);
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
  } catch (error) {
    if (error instanceof Error && error.message === "PROJECT_HAS_UNITS") return errorResponse("Archive projects with units instead of deleting them", 409);
    return errorResponse("Unable to delete project", 500);
  }
}