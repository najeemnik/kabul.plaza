import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { tokenDigest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { projects, visitAppointments } from "@/lib/db/schema";
import { clientIp, errorResponse, isJsonRequest, isSameOrigin, okResponse, parseJsonBody, rateLimit, rateLimitResponse } from "@/lib/security";
import { tokenSchema } from "@/lib/visits/schema";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request) || !isJsonRequest(request)) return errorResponse("Invalid request", 403);
  const limit = await rateLimit(`visit-status:${clientIp(request)}`, { max: 30, windowMs: 600000 });
  if (!limit.ok) return rateLimitResponse(limit);
  const body = await parseJsonBody(request, 2048); if (!body.ok) return body.response;
  const parsed = tokenSchema.safeParse(body.data); if (!parsed.success) return errorResponse("Invalid tracking code", 400);
  try {
    const db = await getDb();
    const [row] = await db.select({ status: visitAppointments.status, startsAt: visitAppointments.startsAt, endsAt: visitAppointments.endsAt, project: projects.name }).from(visitAppointments).innerJoin(projects, eq(projects.id, visitAppointments.projectId)).where(eq(visitAppointments.tokenHash, tokenDigest(parsed.data.token))).limit(1);
    if (!row) return errorResponse("Tracking code not found", 404);
    const response = okResponse({ appointment: { ...row, timezone: "Asia/Kabul" } }); response.headers.set("Cache-Control", "no-store"); return response;
  } catch { return errorResponse("Unable to retrieve status", 503); }
}
