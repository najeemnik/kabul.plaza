import { and, asc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { startOfKabulDate, endOfKabulDate } from "@/lib/admin/dates";
import { guardApi } from "@/lib/admin/guard";
import { getDb } from "@/lib/db";
import { adminUsers, portalRequests, projects, units, visitAppointments } from "@/lib/db/schema";
import { errorResponse, okResponse } from "@/lib/security";
import { dateSchema } from "@/lib/visits/schema";
const querySchema = z.object({ projectId: z.coerce.number().int().positive().optional(), from: dateSchema.optional(), to: dateSchema.optional(), status: z.enum(["pending", "confirmed", "reschedule_requested", "completed", "cancelled", "rejected"]).optional(), limit: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).max(100000).default(0) }).refine(v => !v.from || !v.to || v.from <= v.to);
export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "inquiries:read"); if (!guard.ok) return guard.response;
  const query = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams)); if (!query.success) return errorResponse("Invalid filters", 400);
  try {
    const db = await getDb(); const conditions: SQL[] = [];
    if (query.data.projectId) conditions.push(eq(visitAppointments.projectId, query.data.projectId));
    if (query.data.from) conditions.push(gte(visitAppointments.startsAt, startOfKabulDate(query.data.from)));
    if (query.data.to) conditions.push(lte(visitAppointments.startsAt, endOfKabulDate(query.data.to)));
    if (query.data.status) conditions.push(eq(visitAppointments.status, query.data.status));
    const where = and(...conditions);
    const day = sql<string>`to_char(${visitAppointments.startsAt} AT TIME ZONE 'Asia/Kabul', 'YYYY-MM-DD')`;
    const [items, counts, days] = await Promise.all([
      db.select({ id: visitAppointments.id, inquiryId: visitAppointments.inquiryId, projectId: visitAppointments.projectId, project: projects.name, unit: units.code, startsAt: visitAppointments.startsAt, endsAt: visitAppointments.endsAt, visitors: visitAppointments.visitors, status: visitAppointments.status, assignedTo: visitAppointments.assignedTo, staffName: adminUsers.name, fullName: portalRequests.fullName, phone: portalRequests.phone, email: portalRequests.email, createdAt: visitAppointments.createdAt }).from(visitAppointments).innerJoin(portalRequests, eq(portalRequests.id, visitAppointments.inquiryId)).innerJoin(projects, eq(projects.id, visitAppointments.projectId)).leftJoin(units, eq(units.id, visitAppointments.unitId)).leftJoin(adminUsers, eq(adminUsers.id, visitAppointments.assignedTo)).where(where).orderBy(asc(visitAppointments.startsAt), asc(visitAppointments.id)).limit(query.data.limit).offset(query.data.offset),
      db.select({ total: sql<number>`count(*)::int` }).from(visitAppointments).where(where),
      db.select({ date: day, count: sql<number>`count(*)::int` }).from(visitAppointments).where(where).groupBy(day),
    ]);
    return okResponse({ appointments: items, total: Number(counts[0]?.total ?? 0), dailyCounts: days, timezone: "Asia/Kabul" });
  } catch { return errorResponse("Unable to load visits", 500); }
}
