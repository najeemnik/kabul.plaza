import { eq, sql } from "drizzle-orm";
import { connection, NextRequest } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { landRegistrations, projects } from "@/lib/db/schema";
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

const LandSchema = z.object({
  programType: z.enum(["buy", "build"]),
  fullName: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .min(6)
    .max(30)
    .regex(/^[+0-9()\s-]+$/),
  areaSqm: z.coerce.number().int().min(50).max(100000),
  allowedFloors: z.coerce.number().int().min(1).max(40).optional().nullable(),
  frontageTier: z.enum(["prime", "main", "secondary"]).optional().nullable(),
  deedStatus: z.enum(["sharia", "court", "pending", "none"]).optional().nullable(),
  message: z.string().trim().max(1000).optional().nullable(),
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
  if (length > 16_000) return errorResponse("Payload too large", 413);

  const ip = clientIp(request);
  const limit = await rateLimit(`land:${ip}`);
  if (!limit.ok) return rateLimitResponse(limit);

  const body = await parseJsonBody(request, 16_000);
  if (!body.ok) return body.response;

  const parsed = LandSchema.safeParse(body.data);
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
      .insert(landRegistrations)
      .values({
        programType: data.programType,
        fullName: sanitizeString(data.fullName),
        phone: sanitizeString(data.phone),
        areaSqm: data.areaSqm,
        allowedFloors: data.allowedFloors ?? null,
        frontageTier: data.frontageTier ?? null,
        deedStatus: data.deedStatus ?? null,
        message: data.message ? sanitizeString(data.message) : null,
        locale: data.locale,
        projectId: data.projectId ?? null,
      })
      .returning({ id: landRegistrations.id });

    await writeAuditLog({
      action: "land.registration.created",
      outcome: "success",
      entityType: "land_registration",
      entityId: row?.id ?? null,
      request,
      metadata: {
        programType: data.programType,
        areaSqm: data.areaSqm,
        locale: data.locale,
      },
    });

    return okResponse({ id: row?.id ?? null, received: true }, 201);
  } catch {
    return errorResponse("Unable to save registration at this time", 500);
  }
}

export async function GET(request: NextRequest) {
  await connection();

  const ip = clientIp(request);
  const limit = await rateLimit(`land-stats:${ip}`, {
    max: 60,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.ok) return rateLimitResponse(limit);

  try {
    const db = await getDb();
    const [row] = await db
      .select({
        total: sql<number>`count(*)::int`,
        buy: sql<number>`count(*) filter (where ${landRegistrations.programType} = 'buy')::int`,
        build: sql<number>`count(*) filter (where ${landRegistrations.programType} = 'build')::int`,
        totalArea: sql<number>`coalesce(sum(${landRegistrations.areaSqm}), 0)::float8`,
      })
      .from(landRegistrations);

    return okResponse({
      stats: {
        totalRegistrations: Number(row?.total ?? 0),
        buyRegistrations: Number(row?.buy ?? 0),
        buildRegistrations: Number(row?.build ?? 0),
        totalAreaSqm: Number(row?.totalArea ?? 0),
      },
      generatedAt: new Date().toISOString(),
    });
  } catch {
    return errorResponse("Unable to load aggregate statistics", 500);
  }
}