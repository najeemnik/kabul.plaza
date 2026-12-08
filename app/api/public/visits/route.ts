import { and, eq, isNull } from "drizzle-orm";
import { NextRequest } from "next/server";
import { generateOpaqueToken, tokenDigest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { portalRequests, projects, units, visitAppointments, visitHistory, visitPolicies } from "@/lib/db/schema";
import { clientIp, errorResponse, isJsonRequest, isSameOrigin, okResponse, parseJsonBody, rateLimit, rateLimitResponse, sanitizeString } from "@/lib/security";
import { visitRequestSchema } from "@/lib/visits/schema";
import { checkCapacity, lockScheduler, slotFor, uniqueViolation, VisitError } from "@/lib/visits/schedule";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request) || !isJsonRequest(request)) return errorResponse("Invalid request", 403);
  const limit = await rateLimit(`visit-submit:${clientIp(request)}`, { max: 8, windowMs: 600000 });
  if (!limit.ok) return rateLimitResponse(limit);
  const body = await parseJsonBody(request, 12000); if (!body.ok) return body.response;
  const parsed = visitRequestSchema.safeParse(body.data); if (!parsed.success) return errorResponse("Validation failed", 400);
  const input = parsed.data;
  if (input.website?.trim()) return okResponse({ received: true, token: null }, 201);
  const name = sanitizeString(input.fullName); const notes = sanitizeString(input.notes || "");
  if (name.length < 2) return errorResponse("Validation failed", 400);
  const token = generateOpaqueToken(); const tokenHash = tokenDigest(token);
  try {
    const db = await getDb();
    await db.transaction(async tx => {
      const scheduler = await lockScheduler(tx);
      if (!scheduler.staffCapacity) throw new VisitError("Visit schedule is not configured", 409);
      let unit: { id: number; code: string; projectId: number } | undefined;
      if (input.unitId) {
        [unit] = await tx.select({ id: units.id, code: units.code, projectId: units.projectId }).from(units).where(and(eq(units.id, input.unitId), eq(units.status, "available"), isNull(units.archivedAt))).for("update");
        if (!unit) throw new VisitError("Unit is not available", 400);
      }
      const [project] = await tx.select({ id: projects.id, code: projects.code }).from(projects).where(and(eq(projects.code, input.project), eq(projects.published, true), isNull(projects.archivedAt))).for("update");
      if (!project || (unit && unit.projectId !== project.id)) throw new VisitError("Project or unit not found", 400);
      const [policy] = await tx.select().from(visitPolicies).where(eq(visitPolicies.projectId, project.id));
      if (!policy) throw new VisitError("Visit schedule is not configured", 409);
      const { start, end } = slotFor(policy, input.date, input.time);
      await checkCapacity(tx, policy, start, end, null, scheduler.staffCapacity);
      const [inquiry] = await tx.insert(portalRequests).values({ requestType: "visit", fullName: name, phone: sanitizeString(input.phone), email: input.email ? sanitizeString(input.email) : null, message: notes, subject: `Project ${project.code}${unit ? ` / Unit ${unit.code}` : ""}`, locale: input.locale, projectId: project.id, unitId: unit?.id ?? null }).returning({ id: portalRequests.id });
      const [appointment] = await tx.insert(visitAppointments).values({ inquiryId: inquiry.id, projectId: project.id, unitId: unit?.id ?? null, phoneNormalized: input.phone.replace(/\D/g, ""), tokenHash, startsAt: start, endsAt: end, visitors: input.visitors }).returning({ id: visitAppointments.id });
      await tx.insert(visitHistory).values({ appointmentId: appointment.id, action: "requested", details: { startsAt: start.toISOString(), endsAt: end.toISOString(), visitors: input.visitors } });
    });
    const response = okResponse({ received: true, token, status: "pending", timezone: "Asia/Kabul" }, 201); response.headers.set("Cache-Control", "no-store"); return response;
  } catch (error) {
    if (error instanceof VisitError) return errorResponse(error.message, error.status);
    if (uniqueViolation(error)) return errorResponse("A request for this time already exists", 409);
    return errorResponse("Unable to submit visit request", 500);
  }
}
