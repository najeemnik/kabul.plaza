import { and, eq, inArray, isNull } from "drizzle-orm";
import { connection, NextRequest } from "next/server";
import { z } from "zod";
import { publicUnitPrice } from "@/lib/compare/pricing";
import { getDb } from "@/lib/db";
import { media, projectPricingPolicies, projects, siteSettings, unitMedia, units } from "@/lib/db/schema";
import { safeCurrency, safeInstallmentPolicy } from "@/lib/settings-config";
import { floorPriceMinor } from "@/lib/sales/pricing";
import { clientIp, errorResponse, okResponse, rateLimit, rateLimitResponse } from "@/lib/security";

export async function GET(request: NextRequest) {
  await connection();
  const limit = await rateLimit(`public-compare:${clientIp(request)}`, { max: 120, windowMs: 600000 });
  if (!limit.ok) return rateLimitResponse(limit);
  const raw = request.nextUrl.searchParams.get("ids") || "";
  const tokens = raw.split(",");
  if (raw.length > 44 || tokens.length < 1 || tokens.length > 4 || tokens.some(token => !/^[1-9]\d{0,9}$/.test(token))) return errorResponse("Invalid unit IDs", 400);
  const parsed = z.array(z.number().int().min(1).max(2147483647)).min(1).max(4).safeParse(tokens.map(Number));
  if (!parsed.success || new Set(parsed.data).size !== parsed.data.length) return errorResponse("Invalid unit IDs", 400);
  try {
    const db = await getDb();
    const [rows, attachments, settings] = await Promise.all([
      db.select({ id: units.id, code: units.code, floor: units.floor, areaSqm: units.areaSqm, bedrooms: units.bedrooms, bathrooms: units.bathrooms, unitType: units.unitType, status: units.status, pricePerSqmMinor: units.pricePerSqmMinor, pricePerSqm: units.pricePerSqm, projectCode: projects.code, slug: projects.slug, name: projects.name, address: projects.address, features: projects.features, projectBase: projects.pricePerSqm, policy: { referenceFloor: projectPricingPolicies.referenceFloor, incrementBps: projectPricingPolicies.incrementBps, incrementsPerFloor: projectPricingPolicies.incrementsPerFloor } }).from(units).innerJoin(projects, eq(projects.id, units.projectId)).leftJoin(projectPricingPolicies, eq(projectPricingPolicies.projectId, projects.id)).where(and(inArray(units.id, parsed.data), isNull(units.archivedAt), eq(projects.published, true), isNull(projects.archivedAt))),
      db.select({ unitId: unitMedia.unitId, kind: unitMedia.kind, url: media.url, alt: media.alt, credit: media.credit }).from(unitMedia).innerJoin(units, eq(units.id, unitMedia.unitId)).innerJoin(media, and(eq(media.id, unitMedia.mediaId), eq(media.projectId, units.projectId))).where(and(inArray(unitMedia.unitId, parsed.data), eq(media.approved, true), eq(media.kind, "image"), eq(media.source, "upload"))),
      db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings).where(inArray(siteSettings.key, ["currency", "installments"])),
    ]);
    const result = rows.map(row => ({ id: row.id, code: row.code, floor: row.floor, areaSqm: row.areaSqm, bedrooms: row.bedrooms, bathrooms: row.bathrooms, unitType: row.unitType, status: row.status, pricePerSqmMinor: publicUnitPrice(row, { pricePerSqm: row.projectBase }, row.policy, floorPriceMinor), project: { code: row.projectCode, slug: row.slug, name: row.name, address: row.address, features: row.features }, media: attachments.filter(item => item.unitId === row.id && (item.kind === "image" || item.kind === "plan") && /^\/api\/media\/file\/images\/[a-f0-9-]+\.webp$/.test(item.url)).map(({ kind, url, alt, credit }) => ({ kind, url, alt, credit })) }));
    const stored = Object.fromEntries(settings.map(row => [row.key, row.value]));
    const response = okResponse({ units: result, settings: { currency: safeCurrency(stored.currency), installments: safeInstallmentPolicy(stored.installments) }, checkedAt: new Date().toISOString() });
    response.headers.set("Cache-Control", "private, no-store, max-age=0"); return response;
  } catch { return errorResponse("Unable to load comparison", 503); }
}
