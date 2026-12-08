import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { guardApi } from "@/lib/admin/guard";
import { getDb } from "@/lib/db";
import { media, unitEvents, unitMedia, units } from "@/lib/db/schema";
import { hasPermission } from "@/lib/rbac";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/security";
import { WorkflowError } from "@/lib/sales/workflow";
const id = z.number().int().positive();
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), unitId: id, mediaId: id, kind: z.enum(["image", "plan"]) }).strict(),
  z.object({ action: z.literal("remove"), unitId: id, id }).strict(),
]);
export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "units:read"); if (!guard.ok) return guard.response;
  const parsed = z.coerce.number().int().positive().safeParse(request.nextUrl.searchParams.get("unitId")); if (!parsed.success) return errorResponse("Invalid unit", 400);
  try {
    const db = await getDb();
    const items = await db.select({ id: unitMedia.id, mediaId: media.id, kind: unitMedia.kind, url: media.url, alt: media.alt }).from(unitMedia).innerJoin(media, eq(unitMedia.mediaId, media.id)).where(eq(unitMedia.unitId, parsed.data));
    return okResponse({ items });
  } catch { return errorResponse("Unable to load unit media", 500); }
}
export async function POST(request: NextRequest) {
  const guard = await guardApi(request, "units:write", { mutation: true }); if (!guard.ok) return guard.response;
  if (!hasPermission(guard.session.role, "media:read")) return errorResponse("Permission denied", 403);
  const body = await parseJsonBody(request, 5000); if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.data); if (!parsed.success) return errorResponse("Validation failed", 400);
  const data = parsed.data;
  try {
    const db = await getDb();
    await db.transaction(async tx => {
      const [unit] = await tx.select().from(units).where(eq(units.id, data.unitId)).for("update");
      if (!unit || unit.archivedAt) throw new WorkflowError("Unit not found", 404);
      if (data.action === "add") {
        const [image] = await tx.select().from(media).where(eq(media.id, data.mediaId)).for("update");
        if (!image || image.kind !== "image" || (image.projectId !== null && image.projectId !== unit.projectId)) throw new WorkflowError("Image is not available for this project", 400);
        await tx.insert(unitMedia).values({ unitId: unit.id, mediaId: image.id, kind: data.kind, createdBy: guard.session.userId });
        await tx.insert(unitEvents).values({ unitId: unit.id, actorId: guard.session.userId, kind: "media.added", details: { mediaId: image.id, type: data.kind } });
      } else {
        const [existing] = await tx.select().from(unitMedia).where(eq(unitMedia.id, data.id));
        if (!existing || existing.unitId !== unit.id) throw new WorkflowError("Image not found", 404);
        await tx.delete(unitMedia).where(eq(unitMedia.id, existing.id));
        await tx.insert(unitEvents).values({ unitId: unit.id, actorId: guard.session.userId, kind: "media.removed", details: { mediaId: existing.mediaId, type: existing.kind } });
      }
    });
    return okResponse({ saved: true });
  } catch (error) {
    if (error instanceof WorkflowError) return errorResponse(error.message, error.status);
    if (error instanceof Error && /unique|duplicate/i.test(error.message)) return errorResponse("Image already attached", 409);
    return errorResponse("Unable to save unit media", 500);
  }
}
