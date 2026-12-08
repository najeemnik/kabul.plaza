import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { startOfKabulDate } from "@/lib/admin/dates";
import { getDb } from "@/lib/db";
import { projects, visitAppointments, visitPolicies, visitSchedulerLock } from "@/lib/db/schema";
import { clientIp, errorResponse, okResponse, rateLimit, rateLimitResponse } from "@/lib/security";
import { dateSchema } from "@/lib/visits/schema";
import { availableSlots, validDate } from "@/lib/visits/schedule";

export async function GET(request: NextRequest) {
  const limit = await rateLimit(`visit-slots:${clientIp(request)}`, { max: 120, windowMs: 600000 });
  if (!limit.ok) return rateLimitResponse(limit);
  const query = z.object({ project: z.string().regex(/^[A-Za-z0-9-]{2,30}$/), date: dateSchema }).safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success || !validDate(query.data.date)) return errorResponse("Invalid date or project", 400);
  try {
    const db = await getDb();
    const [project] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.code, query.data.project), eq(projects.published, true), isNull(projects.archivedAt))).limit(1);
    if (!project) return errorResponse("Project not found", 404);
    const [policy] = await db.select().from(visitPolicies).where(eq(visitPolicies.projectId, project.id));
    const [scheduler] = await db.select().from(visitSchedulerLock).where(eq(visitSchedulerLock.id, 1));
    let slots: { time: string; startsAt: string }[] = [];
    if (policy?.active && scheduler?.staffCapacity) {
      const start = startOfKabulDate(query.data.date); const end = new Date(start.getTime() + 86400000);
      const confirmed = await db.select({ startsAt: visitAppointments.startsAt, endsAt: visitAppointments.endsAt }).from(visitAppointments).where(and(eq(visitAppointments.projectId, project.id), eq(visitAppointments.status, "confirmed"), lt(visitAppointments.startsAt, end), gt(visitAppointments.endsAt, start)));
      slots = await availableSlots(policy, query.data.date, confirmed);
    }
    const response = okResponse({ timezone: "Asia/Kabul", configured: Boolean(policy?.active && scheduler?.staffCapacity), slots });
    response.headers.set("Cache-Control", "no-store"); return response;
  } catch { return errorResponse("Unable to load visit times", 503); }
}
