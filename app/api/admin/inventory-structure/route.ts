import { asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { guardApi } from "@/lib/admin/guard";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { buildings, floors, projects } from "@/lib/db/schema";
import { errorResponse, okResponse, parseJsonBody, sanitizeString } from "@/lib/security";

const positiveId = z.number().int().positive().max(2147483647);
const bodySchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("building"), projectId: positiveId, name: z.string().trim().min(1).max(120) }).strict(),
  z.object({ type: z.literal("floor"), buildingId: positiveId, number: z.number().int().min(-10).max(200) }).strict(),
]);
export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "units:read"); if (!guard.ok) return guard.response;
  const parsed = z.coerce.number().int().positive().safeParse(request.nextUrl.searchParams.get("projectId"));
  if (!parsed.success) return errorResponse("Invalid project", 400);
  try {
    const db = await getDb();
    const entries = await db.select().from(buildings).where(eq(buildings.projectId, parsed.data)).orderBy(asc(buildings.name));
    const levels = await db.select({ id: floors.id, buildingId: floors.buildingId, number: floors.number }).from(floors).innerJoin(buildings, eq(floors.buildingId, buildings.id)).where(eq(buildings.projectId, parsed.data)).orderBy(asc(floors.number));
    return okResponse({ buildings: entries, floors: levels });
  } catch { return errorResponse("Unable to load buildings", 500); }
}
export async function POST(request: NextRequest) {
  const guard = await guardApi(request, "units:write", { mutation: true }); if (!guard.ok) return guard.response;
  const body = await parseJsonBody(request, 5000); if (!body.ok) return body.response;
  const parsed = bodySchema.safeParse(body.data); if (!parsed.success) return errorResponse("Validation failed", 400);
  try {
    const db = await getDb(); const data = parsed.data;
    if (data.type === "building") {
      const name = sanitizeString(data.name).trim(); if (!name) return errorResponse("Invalid name", 400);
      const [project] = await db.select({ id: projects.id, archivedAt: projects.archivedAt }).from(projects).where(eq(projects.id, data.projectId));
      if (!project || project.archivedAt) return errorResponse("Project not found", 404);
      const [row] = await db.insert(buildings).values({ projectId: data.projectId, name }).returning();
      await writeAuditLog({ action: "admin.building.create", outcome: "success", actorUserId: guard.session.userId, entityType: "building", entityId: row.id, request });
      return okResponse({ id: row.id }, 201);
    }
    const [building] = await db.select({ id: buildings.id }).from(buildings).where(eq(buildings.id, data.buildingId));
    if (!building) return errorResponse("Building not found", 404);
    const [row] = await db.insert(floors).values({ buildingId: data.buildingId, number: data.number }).returning();
    await writeAuditLog({ action: "admin.floor.create", outcome: "success", actorUserId: guard.session.userId, entityType: "floor", entityId: row.id, request });
    return okResponse({ id: row.id }, 201);
  } catch (error) {
    if (error instanceof Error && /unique|duplicate/i.test(error.message)) return errorResponse("Record already exists", 409);
    return errorResponse("Unable to save structure", 500);
  }
}
