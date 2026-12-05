import { and, asc, eq, isNull } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { UnitInputSchema, UnitStatusSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { buildings, floors, projects, unitEvents, units } from "@/lib/db/schema";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  sanitizeString,
} from "@/lib/security";

const QuerySchema = z.object({
  projectId: z.coerce.number().int().positive().optional(),
  status: UnitStatusSchema.optional(),
});

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "units:read");
  if (!guard.ok) return guard.response;

  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return errorResponse("Invalid filters", 400);

  try {
    const db = await getDb();
    const conditions = [isNull(units.archivedAt)];
    if (parsed.data.projectId) conditions.push(eq(units.projectId, parsed.data.projectId));
    if (parsed.data.status) conditions.push(eq(units.status, parsed.data.status));

    const rows = await db
      .select({
        unit: units,
        projectCode: projects.code,
        projectName: projects.name,
      })
      .from(units)
      .innerJoin(projects, eq(units.projectId, projects.id))
      .where(and(...conditions))
      .orderBy(asc(projects.sortOrder), asc(units.floor), asc(units.code))
      .limit(1000);

    return okResponse({
      units: rows.map((row) => ({
        ...row.unit,
        projectCode: row.projectCode,
        projectName: row.projectName,
      })),
    });
  } catch {
    return errorResponse("Unable to load units", 500);
  }
}

export async function POST(request: NextRequest) {
  const guard = await guardApi(request, "units:write", { mutation: true });
  if (!guard.ok) return guard.response;

  const body = await parseJsonBody(request, 20_000);
  if (!body.ok) return body.response;
  const parsed = UnitInputSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("Validation failed", 400, {
      fields: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  const data = parsed.data;
  if (!["available", "unavailable"].includes(data.status) || data.salePrice != null || data.soldAt != null) {
    return errorResponse("Reservations and sales must use the sales workflow", 409);
  }

  try {
    const db = await getDb();
    const [project] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.id, data.projectId))
      .limit(1);
    if (!project) return errorResponse("Project not found", 404);

    const created = await db.transaction(async tx => {
      if ((data.buildingId == null) !== (data.floorId == null)) throw new Error("INVALID_STRUCTURE");
      if (data.buildingId && data.floorId) {
        const [location] = await tx.select({ projectId: buildings.projectId, buildingId: floors.buildingId, number: floors.number }).from(floors).innerJoin(buildings, eq(floors.buildingId, buildings.id)).where(eq(floors.id, data.floorId));
        if (!location || location.projectId !== data.projectId || location.buildingId !== data.buildingId || location.number !== data.floor) throw new Error("INVALID_STRUCTURE");
      }
      const [row] = await tx.insert(units).values({
        projectId: data.projectId,
        code: sanitizeString(data.code).toUpperCase(),
        floor: data.floor,
        buildingId: data.buildingId ?? null,
        floorId: data.floorId ?? null,
        bathrooms: data.bathrooms ?? null,
        unitType: data.unitType ? sanitizeString(data.unitType) : null,
        description: data.description ? { fa: sanitizeString(data.description.fa), en: sanitizeString(data.description.en), ps: sanitizeString(data.description.ps) } : null,
        areaSqm: data.areaSqm,
        pricePerSqm: data.pricePerSqm ?? null,
        pricePerSqmMinor: data.pricePerSqmMinor ?? null,
        bedrooms: data.bedrooms ?? null,
        status: data.status,
        notes: data.notes ? sanitizeString(data.notes) : null,
      }).returning({ id: units.id });
      await tx.insert(unitEvents).values({ unitId: row.id, actorId: guard.session.userId, kind: "unit.created", details: { status: data.status, pricePerSqm: data.pricePerSqm ?? null, pricePerSqmMinor: data.pricePerSqmMinor ?? null } });
      return row;
    });

    await writeAuditLog({
      action: "admin.unit.create",
      outcome: "success",
      ...actor(guard.session),
      entityType: "unit",
      entityId: created?.id ?? null,
      request,
      metadata: { projectId: data.projectId, status: data.status },
    });
    return okResponse({ id: created?.id }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "INVALID_STRUCTURE") return errorResponse("Building or floor does not match the project", 400);
    if (/unique|duplicate/i.test(message)) {
      return errorResponse("Unit code already exists in this project", 409);
    }
    return errorResponse("Unable to create unit", 500);
  }
}

export async function DELETE(request: NextRequest) {
  const guard = await guardApi(request, "units:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const parsed = z
    .object({ id: z.coerce.number().int().positive() })
    .safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return errorResponse("Invalid unit", 400);

  try {
    const db = await getDb();
    const existing = await db.transaction(async tx => {
      const [unit] = await tx.select().from(units).where(eq(units.id, parsed.data.id)).for("update");
      if (!unit || unit.archivedAt) return null;
      if (!["available", "unavailable"].includes(unit.status)) throw new Error("UNIT_NOT_ARCHIVABLE");
      await tx.update(units).set({ archivedAt: new Date(), updatedAt: new Date() }).where(eq(units.id, unit.id));
      await tx.insert(unitEvents).values({ unitId: unit.id, actorId: guard.session.userId, kind: "unit.archived", details: { status: unit.status } });
      return unit;
    });
    if (!existing) return errorResponse("Unit not found", 404);
    await writeAuditLog({
      action: "admin.unit.delete",
      outcome: "success",
      ...actor(guard.session),
      entityType: "unit",
      entityId: existing.id,
      request,
      metadata: { projectId: existing.projectId },
    });
    return okResponse({ deleted: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNIT_NOT_ARCHIVABLE") return errorResponse("Reserved or sold units cannot be archived", 409);
    return errorResponse("Unable to archive unit", 500);
  }
}