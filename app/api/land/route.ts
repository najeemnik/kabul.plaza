import { desc } from "drizzle-orm";
import { connection, NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { landRegistrations } from "@/lib/db/schema";
import {
  clientIp,
  errorResponse,
  isJsonRequest,
  isSameOrigin,
  okResponse,
  parseJsonBody,
  rateLimit,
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
  website: z.string().max(200).optional(),
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse("Cross-origin request rejected", 403);
  if (!isJsonRequest(request)) return errorResponse("Content-Type must be application/json", 415);

  const length = Number(request.headers.get("content-length") || 0);
  if (length > 16_000) return errorResponse("Payload too large", 413);

  const ip = clientIp(request);
  const limit = rateLimit(`land:${ip}`);
  if (!limit.ok) {
    return errorResponse("Too many requests", 429, { retryAfter: limit.retryAfter });
  }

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
      })
      .returning({ id: landRegistrations.id });

    return okResponse({ id: row?.id ?? null, received: true }, 201);
  } catch {
    return errorResponse("Unable to save registration at this time", 500);
  }
}

export async function GET() {
  await connection();
  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: landRegistrations.id,
        programType: landRegistrations.programType,
        fullName: landRegistrations.fullName,
        areaSqm: landRegistrations.areaSqm,
        createdAt: landRegistrations.createdAt,
      })
      .from(landRegistrations)
      .orderBy(desc(landRegistrations.createdAt))
      .limit(6);

    const feed = rows.map((row) => ({
      id: row.id,
      programType: row.programType,
      name: row.fullName.split(/\s+/)[0]?.slice(0, 24) || "—",
      areaSqm: row.areaSqm,
      createdAt: row.createdAt,
    }));

    return okResponse({ registrations: feed });
  } catch {
    return errorResponse("Unable to load registrations", 500);
  }
}