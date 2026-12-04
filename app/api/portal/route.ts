import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { portalRequests, projects } from "@/lib/db/schema";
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
  projectId: z.coerce.number().int().positive().optional().nullable(),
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
  if (data.website && data.website.trim().length > 0) {
    return okResponse({ id: null, received: true }, 201);
  }

  try {
    const db = await getDb();
    if (data.projectId) {
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.id, data.projectId))
        .limit(1);
      if (!project) return errorResponse("Project not found", 400);
    }
    const [row] = await db
      .insert(portalRequests)
      .values({
        requestType: data.requestType,
        fullName: sanitizeString(data.fullName),
        email: data.email ? sanitizeString(data.email) : null,
        phone: data.phone ? sanitizeString(data.phone) : null,
        agency: data.agency ? sanitizeString(data.agency) : null,
        subject: data.subject ? sanitizeString(data.subject) : null,
        warrantyTerm: data.warrantyTerm ?? null,
        message: sanitizeString(data.message),
        locale: data.locale,
        projectId: data.projectId ?? null,
      })
      .returning({ id: portalRequests.id });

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
  } catch {
    return errorResponse("Unable to send request at this time", 500);
  }
}