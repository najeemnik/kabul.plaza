import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { connection, NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { buildings, floors, media, projectPricingPolicies, projects, unitMedia, units } from "@/lib/db/schema";
import { publicUnitPrice } from "@/lib/compare/pricing";
import { floorPriceMinor } from "@/lib/sales/pricing";
import { clientIp, errorResponse, okResponse, rateLimit, rateLimitResponse } from "@/lib/security";

// Explicit allowlist: never include private notes, sale prices, or customer data.
export async function GET(request: NextRequest) {
  await connection();
  const limit = await rateLimit(`public-inventory:${clientIp(request)}`, { max: 120, windowMs: 10 * 60 * 1000 });
  if (!limit.ok) return rateLimitResponse(limit);
  const code = z.string().trim().min(1).max(80).safeParse(request.nextUrl.searchParams.get("project"));
  if (!code.success) return errorResponse("Invalid project", 400);
  try {
    const db = await getDb();
    const [project] = await db.select({ id: projects.id, pricePerSqm: projects.pricePerSqm }).from(projects)
      .where(and(eq(projects.code, code.data), eq(projects.published, true), isNull(projects.archivedAt))).limit(1);
    if (!project) return errorResponse("Project not found", 404);
    const [policy] = await db.select().from(projectPricingPolicies).where(eq(projectPricingPolicies.projectId, project.id));
    const inventory = await db.select({ id: units.id, code: units.code, floor: units.floor, buildingId: units.buildingId, floorId: units.floorId, areaSqm: units.areaSqm, bedrooms: units.bedrooms, bathrooms: units.bathrooms, unitType: units.unitType, description: units.description, building: buildings.name, status: units.status, pricePerSqm: units.pricePerSqm, pricePerSqmMinor: units.pricePerSqmMinor })
      .from(units).leftJoin(buildings, eq(units.buildingId, buildings.id)).where(and(eq(units.projectId, project.id), isNull(units.archivedAt))).orderBy(asc(units.floor), asc(units.code));
    const attachments = inventory.length ? await db.select({ unitId: unitMedia.unitId, kind: unitMedia.kind, url: media.url, alt: media.alt }).from(unitMedia).innerJoin(media, eq(unitMedia.mediaId, media.id)).where(and(inArray(unitMedia.unitId, inventory.map(unit => unit.id)), eq(media.approved, true), eq(media.projectId, project.id), eq(media.kind, "image"), eq(media.source, "upload"))) : [];
    const publicUnits = inventory.map(unit => ({ ...unit, media: attachments.filter(item => item.unitId === unit.id).map(({ kind, url, alt }) => ({ kind, url, alt })), pricePerSqmMinor: publicUnitPrice(unit, project, policy ?? null, floorPriceMinor) }));
    const buildingList = await db.select({ id: buildings.id, name: buildings.name }).from(buildings).where(eq(buildings.projectId, project.id)).orderBy(asc(buildings.name));
    const floorList = await db.select({ id: floors.id, buildingId: floors.buildingId, number: floors.number }).from(floors).innerJoin(buildings, eq(floors.buildingId, buildings.id)).where(eq(buildings.projectId, project.id)).orderBy(asc(floors.number));
    const response = okResponse({ units: publicUnits, buildings: buildingList, floors: floorList });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return errorResponse("Unable to load inventory", 503);
  }
}
