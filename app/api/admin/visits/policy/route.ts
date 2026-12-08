import { and, eq, gt, isNull } from "drizzle-orm";
import { NextRequest } from "next/server";
import { guardApi, actor } from "@/lib/admin/guard";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { projects, visitAppointments, visitPolicies, visitSchedulerLock } from "@/lib/db/schema";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/security";
import { minutes, visitPolicySchema } from "@/lib/visits/schema";
import { lockScheduler, VisitError } from "@/lib/visits/schedule";

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "inquiries:read"); if (!guard.ok) return guard.response;
  try {
    const db = await getDb();
    const [policies, scheduler] = await Promise.all([db.select().from(visitPolicies), db.select().from(visitSchedulerLock).where(eq(visitSchedulerLock.id, 1))]);
    return okResponse({ policies, staffCapacity: scheduler[0]?.staffCapacity ?? null });
  } catch { return errorResponse("Unable to load visit policies", 500); }
}
export async function PUT(request: NextRequest) {
  const guard = await guardApi(request, "settings:write", { mutation: true }); if (!guard.ok) return guard.response;
  const body = await parseJsonBody(request, 10000); if (!body.ok) return body.response;
  const parsed = visitPolicySchema.safeParse(body.data); if (!parsed.success) return errorResponse("Validation failed", 400);
  const data = parsed.data;
  try {
    const db = await getDb();
    await db.transaction(async tx => {
      const scheduler = await lockScheduler(tx);
      const [project] = await tx.select({ id: projects.id }).from(projects).where(and(eq(projects.id, data.projectId), isNull(projects.archivedAt))).for("update");
      if (!project) throw new VisitError("Project not found", 404);
      const [policy] = await tx.select().from(visitPolicies).where(eq(visitPolicies.projectId, data.projectId));
      const changed = !policy || policy.timezone !== data.timezone || policy.startMinutes !== minutes(data.startTime) || policy.endMinutes !== minutes(data.endTime) || policy.slotMinutes !== data.slotMinutes || policy.capacity !== data.capacity || JSON.stringify([...policy.weekdays].sort()) !== JSON.stringify([...data.weekdays].sort());
      if (changed) {
        const [future] = await tx.select({ id: visitAppointments.id }).from(visitAppointments).where(and(eq(visitAppointments.projectId, data.projectId), eq(visitAppointments.status, "confirmed"), gt(visitAppointments.endsAt, new Date()))).limit(1);
        if (future) throw new VisitError("Cancel or reschedule future confirmed visits before changing this policy", 409);
      }
      if (scheduler.staffCapacity !== data.staffCapacity) {
        const [future] = await tx.select({ id: visitAppointments.id }).from(visitAppointments).where(and(eq(visitAppointments.status, "confirmed"), gt(visitAppointments.endsAt, new Date()))).limit(1);
        if (future) throw new VisitError("Cancel or reschedule future confirmed visits before changing staff capacity", 409);
      }
      await tx.update(visitSchedulerLock).set({ staffCapacity: data.staffCapacity }).where(eq(visitSchedulerLock.id, 1));
      const values = { projectId: data.projectId, timezone: data.timezone, weekdays: [...data.weekdays].sort(), startMinutes: minutes(data.startTime), endMinutes: minutes(data.endTime), slotMinutes: data.slotMinutes, capacity: data.capacity, active: data.active, updatedBy: guard.session.userId, updatedAt: new Date() };
      await tx.insert(visitPolicies).values(values).onConflictDoUpdate({ target: visitPolicies.projectId, set: values });
    });
    await writeAuditLog({ action: "admin.visit.policy", outcome: "success", ...actor(guard.session), entityType: "project", entityId: data.projectId, request, metadata: { timezone: data.timezone, weekdays: data.weekdays, startTime: data.startTime, endTime: data.endTime, slotMinutes: data.slotMinutes, capacity: data.capacity, staffCapacity: data.staffCapacity, active: data.active } });
    return okResponse({ updated: true });
  } catch (error) { if (error instanceof VisitError) return errorResponse(error.message, error.status); return errorResponse("Unable to save visit policy", 500); }
}
