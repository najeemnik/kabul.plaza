import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { UnitPatchSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { projects, units } from "@/lib/db/schema";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  sanitizeString,
} from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "units:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const params = z.object({ id: z.coerce.number().int().positive() }).safeParse(await context.params);
  if (!params.success) return errorResponse("Invalid unit", 400);

  const body = await parseJsonBody(request, 20_000);
  if (!body.ok) return body.response;
  const parsed = UnitPatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("Validation failed", 400, {
      fields: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const db = await getDb();
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(units)
        .where(eq(units.id, params.data.id))
        .limit(1)
        .for("update");
      if (!existing) return { error: "Unit not found", status: 404 } as const;

      const data = parsed.data;
      if (data.projectId !== undefined) {
        const [project] = await tx
          .select({ id: projects.id })
          .from(projects)
          .where(eq(projects.id, data.projectId))
          .limit(1);
        if (!project) return { error: "Project not found", status: 404 } as const;
      }
      const nextStatus = data.status ?? existing.status;
      const nextSalePrice =
        data.salePrice !== undefined ? data.salePrice : existing.salePrice;
      if (nextStatus === "sold" && (!nextSalePrice || nextSalePrice <= 0)) {
        return { error: "A recorded sale price is required for sold units", status: 400 } as const;
      }
      if (
        nextStatus !== "sold" &&
        ((data.salePrice !== undefined && data.salePrice !== null) ||
          (data.soldAt !== undefined && data.soldAt !== null))
      ) {
        return { error: "Sale price and sale date are only valid for sold units", status: 400 } as const;
      }

      const update: Partial<typeof units.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (data.projectId !== undefined) update.projectId = data.projectId;
      if (data.code !== undefined) update.code = sanitizeString(data.code).toUpperCase();
      if (data.floor !== undefined) update.floor = data.floor;
      if (data.areaSqm !== undefined) update.areaSqm = data.areaSqm;
      if (data.pricePerSqm !== undefined) update.pricePerSqm = data.pricePerSqm;
      if (data.bedrooms !== undefined) update.bedrooms = data.bedrooms;
      if (data.notes !== undefined) {
        update.notes = data.notes ? sanitizeString(data.notes) : null;
      }
      if (data.status !== undefined) {
        update.status = data.status;
        if (data.status === "sold") {
          update.salePrice = nextSalePrice;
          update.soldAt = data.soldAt
            ? new Date(data.soldAt)
            : existing.soldAt ?? new Date();
        } else {
          update.salePrice = null;
          update.soldAt = null;
        }
      } else {
        if (data.salePrice !== undefined) update.salePrice = data.salePrice;
        if (data.soldAt !== undefined) {
          if (nextStatus === "sold" && data.soldAt === null) {
            return { error: "A sale date is required for sold units", status: 400 } as const;
          }
          update.soldAt = data.soldAt ? new Date(data.soldAt) : null;
        }
      }

      await tx.update(units).set(update).where(eq(units.id, existing.id));
      return { from: existing.status, to: nextStatus } as const;
    });
    if (result.error) return errorResponse(result.error, result.status);
    await writeAuditLog({
      action: "admin.unit.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: "unit",
      entityId: params.data.id,
      request,
      metadata: { from: result.from, to: result.to },
    });
    return okResponse({ updated: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|duplicate/i.test(message)) {
      return errorResponse("Unit code already exists in this project", 409);
    }
    return errorResponse("Unable to update unit", 500);
  }
}