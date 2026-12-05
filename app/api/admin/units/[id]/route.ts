import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { guardApi } from "@/lib/admin/guard";
import { UnitPatchSchema } from "@/lib/admin/validators";
import { getDb } from "@/lib/db";
import { buildings, floors, projects, sales, unitEvents, unitMedia, portalRequests, visitAppointments, units } from "@/lib/db/schema";
import { errorResponse, okResponse, parseJsonBody, sanitizeString } from "@/lib/security";
import { WorkflowError } from "@/lib/sales/workflow";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "units:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const params = z.object({ id: z.coerce.number().int().positive() }).safeParse(await context.params);
  if (!params.success) return errorResponse("Invalid unit", 400);
  const body = await parseJsonBody(request, 20_000);
  if (!body.ok) return body.response;
  const parsed = UnitPatchSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);
  const data = parsed.data;
  if ((data.status !== undefined && !["available", "unavailable"].includes(data.status)) || data.salePrice != null || data.soldAt != null) return errorResponse("Reservations and sales must use the sales workflow", 409);
  try {
    const db = await getDb();
    await db.transaction(async tx => {
      const [existing] = await tx.select().from(units).where(eq(units.id, params.data.id)).for("update");
      if (!existing || existing.archivedAt) throw new WorkflowError("Unit not found", 404);
      if (!["available", "unavailable"].includes(existing.status)) throw new WorkflowError("Reserved or sold units cannot be edited");
      if (data.projectId !== undefined && data.projectId !== existing.projectId) {
        const [project] = await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, data.projectId));
        if (!project) throw new WorkflowError("Project not found", 404);
        const [priorSale] = await tx.select({ id: sales.id }).from(sales).where(eq(sales.unitId, existing.id)).limit(1);
        if (priorSale) throw new WorkflowError("A unit with sales history cannot be moved");
        const [inquiry] = await tx.select({ id: portalRequests.id }).from(portalRequests).where(eq(portalRequests.unitId, existing.id)).limit(1);
        if (inquiry) throw new WorkflowError("A unit with linked inquiries cannot be moved");
        const [visit] = await tx.select({ id: visitAppointments.id }).from(visitAppointments).where(eq(visitAppointments.unitId, existing.id)).limit(1);
        if (visit) throw new WorkflowError("A unit with visit history cannot be moved");
        const [attachment] = await tx.select({ id: unitMedia.id }).from(unitMedia).where(eq(unitMedia.unitId, existing.id)).limit(1);
        if (attachment) throw new WorkflowError("Detach media before moving the unit");
        // A structural move must not invalidate a building/floor assignment.
        if (existing.buildingId || existing.floorId) throw new WorkflowError("Remove the building assignment before moving the unit");
      }
      const buildingId = data.buildingId === undefined ? existing.buildingId : data.buildingId;
      const floorId = data.floorId === undefined ? existing.floorId : data.floorId;
      if ((buildingId == null) !== (floorId == null)) throw new WorkflowError("Building and floor must be selected together", 400);
      if (buildingId && floorId) {
        const [location] = await tx.select({ projectId: buildings.projectId, buildingId: floors.buildingId, number: floors.number }).from(floors).innerJoin(buildings, eq(floors.buildingId, buildings.id)).where(eq(floors.id, floorId));
        if (!location || location.projectId !== (data.projectId ?? existing.projectId) || location.buildingId !== buildingId || location.number !== (data.floor ?? existing.floor)) throw new WorkflowError("Building or floor does not match the project", 400);
      }
      const update: Partial<typeof units.$inferInsert> = { updatedAt: new Date() };
      if (data.projectId !== undefined) update.projectId = data.projectId;
      if (data.code !== undefined) update.code = sanitizeString(data.code).toUpperCase();
      if (data.floor !== undefined) update.floor = data.floor;
      if (data.areaSqm !== undefined) update.areaSqm = data.areaSqm;
      if (data.pricePerSqm !== undefined) update.pricePerSqm = data.pricePerSqm;
      if (data.pricePerSqmMinor !== undefined) update.pricePerSqmMinor = data.pricePerSqmMinor;
      if (data.bedrooms !== undefined) update.bedrooms = data.bedrooms;
      if (data.bathrooms !== undefined) update.bathrooms = data.bathrooms;
      if (data.unitType !== undefined) update.unitType = data.unitType ? sanitizeString(data.unitType) : null;
      if (data.description !== undefined) update.description = data.description ? { fa: sanitizeString(data.description.fa), en: sanitizeString(data.description.en), ps: sanitizeString(data.description.ps) } : null;
      if (data.buildingId !== undefined) update.buildingId = data.buildingId;
      if (data.floorId !== undefined) update.floorId = data.floorId;
      if (data.notes !== undefined) update.notes = data.notes ? sanitizeString(data.notes) : null;
      if (data.status !== undefined) update.status = data.status;
      await tx.update(units).set(update).where(eq(units.id, existing.id));
      await tx.insert(unitEvents).values({ unitId: existing.id, actorId: guard.session.userId, kind: "unit.updated", details: { from: existing.status, to: data.status ?? existing.status, previousPricePerSqm: existing.pricePerSqm, newPricePerSqm: data.pricePerSqm === undefined ? existing.pricePerSqm : data.pricePerSqm, previousPriceMinor: existing.pricePerSqmMinor, newPriceMinor: data.pricePerSqmMinor === undefined ? existing.pricePerSqmMinor : data.pricePerSqmMinor } });
    });
    return okResponse({ updated: true });
  } catch (error) {
    if (error instanceof WorkflowError) return errorResponse(error.message, error.status);
    if (error instanceof Error && /unique|duplicate/i.test(error.message)) return errorResponse("Unit code already exists in this project", 409);
    return errorResponse("Unable to update unit", 500);
  }
}
