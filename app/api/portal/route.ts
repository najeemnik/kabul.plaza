import { and, eq, isNull } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { portalRequests, projects, units } from "@/lib/db/schema";
import {
  clientIp,
  errorResponse,
  isJsonRequest,
  isSameOrigin,
  okResponse,
  parseJsonBody,
  rateLimit,
  rateLimitResponse,
  sanitizeString,
} from "@/lib/security";

const PortalSchema = z.object({
  requestType: z.enum([
    "warranty",
    "realtor",
    "contact",
    "apartment",
    "apartment_purchase",
    "land_purchase",
    "partnership",
    "visit",
    "cooperation",
  ]),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200).optional().nullable().or(z.literal("")),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[+0-9()\s-]*$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  agency: z.string().trim().max(160).optional().nullable(),
  subject: z.string().trim().max(200).optional().nullable(),
  warrantyTerm: z.enum(["90d", "1y", "2y"]).optional().nullable(),
  message: z.string().trim().min(5).max(2000),
  locale: z.enum(["fa", "en", "ps"]).default("fa"),
  projectId: z.coerce.number().int().positive().max(2147483647).optional().nullable(),
  unitId: z.number().int().positive().max(2147483647).optional().nullable(),
  website: z.string().max(200).optional(),
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse("Cross-origin request rejected", 403);
  if (!isJsonRequest(request)) {
    return errorResponse("Content-Type must be application/json", 415);
  }

  const length = Number(request.headers.get("content-length") || 0);
  if (length > 20_000) return errorResponse("Payload too large", 413);

  const ip = clientIp(request);
  const limit = await rateLimit(`portal:${ip}`);
  if (!limit.ok) return rateLimitResponse(limit);

  const body = await parseJsonBody(request, 20_000);
  if (!body.ok) return body.response;

  const parsed = PortalSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("Validation failed", 400, {
      fields: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const data = parsed.data;
  if (sanitizeString(data.fullName).length < 2 || sanitizeString(data.message).length < 5) return errorResponse("Validation failed", 400);
  if (data.projectId && ["apartment_purchase", "visit"].includes(data.requestType)) {
    if (!data.phone && !data.email) return errorResponse("Phone or email required", 400);
    if (data.phone && data.phone.replace(/\D/g, "").length < 6) return errorResponse("Invalid phone", 400);
  }
  if (data.website && data.website.trim().length > 0) {
    return okResponse({ id: null, received: true }, 201);
  }

  try {
    const db = await getDb();
    if (data.unitId && !data.projectId) return errorResponse("Project required for unit", 400);
    const row = await db.transaction(async tx => {
      let subject = data.subject ? sanitizeString(data.subject) : "";
      let unit: { code: string } | undefined;
      // Same unit-first lock order as unit editing/archival; this prevents a
      // simultaneous project move from changing the validated association.
      if (data.unitId) {
        [unit] = await tx.select({ code: units.code }).from(units).where(and(eq(units.id, data.unitId), eq(units.projectId, data.projectId!), isNull(units.archivedAt))).for("update").limit(1);
        if (!unit) throw new Error("INVALID_UNIT");
      }
      if (data.projectId) {
        const [project] = await tx.select({ id: projects.id, code: projects.code }).from(projects)
          .where(and(eq(projects.id, data.projectId), eq(projects.published, true), isNull(projects.archivedAt))).for("update").limit(1);
        if (!project) throw new Error("INVALID_PROJECT");
        subject = `Project ${project.code}${unit ? ` / Unit ${unit.code}` : ""}${subject ? ` — ${subject}` : ""}`.slice(0, 200);
      }
      const [created] = await tx.insert(portalRequests).values({
        requestType: data.requestType,
        fullName: sanitizeString(data.fullName),
        email: data.email ? sanitizeString(data.email) : null,
        phone: data.phone ? sanitizeString(data.phone) : null,
        agency: data.agency ? sanitizeString(data.agency) : null,
        subject: subject || null,
        warrantyTerm: data.warrantyTerm ?? null,
        message: sanitizeString(data.message),
        locale: data.locale,
        projectId: data.projectId ?? null,
        unitId: data.unitId ?? null,
      }).returning({ id: portalRequests.id });
      return created;
    });

    await writeAuditLog({
      action: "portal.request.created",
      outcome: "success",
      entityType: "portal_request",
      entityId: row?.id ?? null,
      request,
      metadata: {
        requestType: data.requestType,
        locale: data.locale,
      },
    });

    return okResponse({ id: row?.id ?? null, received: true }, 201);
  } catch (error) {
    if (error instanceof Error && ["INVALID_UNIT", "INVALID_PROJECT"].includes(error.message)) return errorResponse("Project or unit not found", 400);
    return errorResponse("Unable to send request at this time", 500);
  }
}