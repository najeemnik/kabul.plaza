import { desc, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { startOfKabulDay } from "@/lib/admin/dates";
import { guardApi } from "@/lib/admin/guard";
import { getDb } from "@/lib/db";
import {
  auditLogs,
  landRegistrations,
  portalRequests,
  projects,
  units,
  visitAppointments,
} from "@/lib/db/schema";
import { hasPermission } from "@/lib/rbac";
import { errorResponse, okResponse } from "@/lib/security";

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "dashboard:view");
  if (!guard.ok) return guard.response;

  try {
    const db = await getDb();
    const startToday = startOfKabulDay();

    const [
      projectTotals,
      unitTotals,
      landTotals,
      portalTotals,
      landToday,
      portalToday,
      recentActivity,
    ] = await Promise.all([
      db
        .select({
          total: sql<number>`count(*)::int`,
          published: sql<number>`count(*) filter (where ${projects.published} = true and ${projects.archivedAt} is null)::int`,
          averageProgress: sql<number>`coalesce(round(avg(${projects.completion})), 0)::int`,
        })
        .from(projects)
        .where(isNull(projects.archivedAt)),
      db
        .select({
          total: sql<number>`count(*)::int`,
          available: sql<number>`count(*) filter (where ${units.status} = 'available')::int`,
          reserved: sql<number>`count(*) filter (where ${units.status} = 'reserved')::int`,
          sold: sql<number>`count(*) filter (where ${units.status} = 'sold')::int`,
        })
        .from(units).where(isNull(units.archivedAt)),
      db.select({ total: sql<number>`count(*)::int` }).from(landRegistrations),
      db.select({ total: sql<number>`count(*)::int` }).from(portalRequests),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(landRegistrations)
        .where(gte(landRegistrations.createdAt, startToday)),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(portalRequests)
        .where(gte(portalRequests.createdAt, startToday)),
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          outcome: auditLogs.outcome,
          actorEmail: auditLogs.actorEmail,
          entityType: auditLogs.entityType,
          entityId: auditLogs.entityId,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .where(isNotNull(auditLogs.actorUserId))
        .orderBy(desc(auditLogs.createdAt))
        .limit(10),
    ]);

    const pendingVisits = hasPermission(guard.session.role, "inquiries:read") ? await db.select({ total: sql<number>`count(*)::int` }).from(visitAppointments).where(eq(visitAppointments.status, "pending")) : [];
    return okResponse({
      stats: {
        projects: Number(projectTotals[0]?.total ?? 0),
        publishedProjects: Number(projectTotals[0]?.published ?? 0),
        averageProgress: Number(projectTotals[0]?.averageProgress ?? 0),
        units: Number(unitTotals[0]?.total ?? 0),
        availableUnits: Number(unitTotals[0]?.available ?? 0),
        reservedUnits: Number(unitTotals[0]?.reserved ?? 0),
        soldUnits: Number(unitTotals[0]?.sold ?? 0),
        inquiries:
          Number(landTotals[0]?.total ?? 0) + Number(portalTotals[0]?.total ?? 0),
        pendingVisits: Number(pendingVisits[0]?.total ?? 0),
        todayInquiries:
          Number(landToday[0]?.total ?? 0) + Number(portalToday[0]?.total ?? 0),
      },
      recentActivity,
      generatedAt: new Date().toISOString(),
    });
  } catch {
    return errorResponse("Unable to load dashboard", 500);
  }
}