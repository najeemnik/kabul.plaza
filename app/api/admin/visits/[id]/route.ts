import { and, asc, eq, isNull } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { adminUsers, portalRequests, projects, units, visitAppointments, visitHistory, visitPolicies } from "@/lib/db/schema";
import { hasPermission } from "@/lib/rbac";
import { errorResponse, okResponse, parseJsonBody, sanitizeString } from "@/lib/security";
import { visitActionSchema } from "@/lib/visits/schema";
import { checkCapacity, lockScheduler, slotFor, uniqueViolation, VisitError } from "@/lib/visits/schedule";

type Context = { params: Promise<{ id: string }> };
async function idOf(context: Context) { const parsed = z.coerce.number().int().positive().safeParse((await context.params).id); return parsed.success ? parsed.data : null; }
export async function GET(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "inquiries:read"); if (!guard.ok) return guard.response;
  const id = await idOf(context); if (!id) return errorResponse("Invalid visit", 400);
  try {
    const db = await getDb();
    const [appointment] = await db.select({ id: visitAppointments.id, inquiryId: visitAppointments.inquiryId, projectId: visitAppointments.projectId, project: projects.name, unitId: visitAppointments.unitId, unit: units.code, startsAt: visitAppointments.startsAt, endsAt: visitAppointments.endsAt, visitors: visitAppointments.visitors, status: visitAppointments.status, assignedTo: visitAppointments.assignedTo, fullName: portalRequests.fullName, phone: portalRequests.phone, email: portalRequests.email, customerNotes: portalRequests.message, createdAt: visitAppointments.createdAt }).from(visitAppointments).innerJoin(portalRequests, eq(portalRequests.id, visitAppointments.inquiryId)).innerJoin(projects, eq(projects.id, visitAppointments.projectId)).leftJoin(units, eq(units.id, visitAppointments.unitId)).where(eq(visitAppointments.id, id)).limit(1);
    if (!appointment) return errorResponse("Visit not found", 404);
    const history = await db.select({ id: visitHistory.id, action: visitHistory.action, note: visitHistory.note, details: visitHistory.details, createdAt: visitHistory.createdAt, actorName: adminUsers.name }).from(visitHistory).leftJoin(adminUsers, eq(adminUsers.id, visitHistory.actorId)).where(eq(visitHistory.appointmentId, id)).orderBy(asc(visitHistory.id));
    return okResponse({ appointment, history });
  } catch { return errorResponse("Unable to load visit", 500); }
}
export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "inquiries:write", { mutation: true }); if (!guard.ok) return guard.response;
  const id = await idOf(context); if (!id) return errorResponse("Invalid visit", 400);
  const body = await parseJsonBody(request, 12000); if (!body.ok) return body.response;
  const parsed = visitActionSchema.safeParse(body.data); if (!parsed.success) return errorResponse("Validation failed", 400);
  const action = parsed.data;
  if (["assign", "confirm", "reschedule"].includes(action.action) && !hasPermission(guard.session.role, "inquiries:assign")) return errorResponse("Permission denied", 403);
  try {
    const db = await getDb();
    const result = await db.transaction(async tx => {
      const scheduler = await lockScheduler(tx);
      const [current] = await tx.select().from(visitAppointments).where(eq(visitAppointments.id, id)).for("update");
      if (!current) throw new VisitError("Visit not found", 404);
      if (action.action === "note") {
        const note = sanitizeString(action.note); if (!note) throw new VisitError("Note required");
        await tx.insert(visitHistory).values({ appointmentId: id, actorId: guard.session.userId, action: "note", note });
        return { status: current.status };
      }
      if (["completed", "cancelled", "rejected"].includes(current.status)) throw new VisitError("Visit is already closed", 409);
      let staffId = current.assignedTo;
      if (action.action === "assign" || action.action === "confirm" || action.action === "reschedule") staffId = action.assignedTo;
      if (staffId) {
        const [staff] = await tx.select({ id: adminUsers.id, role: adminUsers.role, active: adminUsers.active }).from(adminUsers).where(eq(adminUsers.id, staffId)).for("update");
        if (!staff || !staff.active || !hasPermission(staff.role, "inquiries:write")) throw new VisitError("Staff member is not available for visits");
      }
      let status = current.status; let start = current.startsAt; let end = current.endsAt;
      if (action.action === "confirm" || action.action === "reschedule" || (action.action === "assign" && current.status === "confirmed")) {
        if (action.action === "confirm" && !["pending", "reschedule_requested"].includes(current.status)) throw new VisitError("Visit cannot be confirmed", 409);
        if (action.action === "assign" && current.status === "confirmed" && !staffId) throw new VisitError("Confirmed visit needs staff", 409);
        if (current.unitId) {
          const [unit] = await tx.select({ id: units.id }).from(units).where(and(eq(units.id, current.unitId), eq(units.projectId, current.projectId), eq(units.status, "available"), isNull(units.archivedAt))).for("update");
          if (!unit) throw new VisitError("The selected unit is no longer available", 409);
        }
        const [project] = await tx.select({ id: projects.id }).from(projects).where(and(eq(projects.id, current.projectId), eq(projects.published, true), isNull(projects.archivedAt))).for("update");
        if (!project) throw new VisitError("Project is not published", 409);
        const [policy] = await tx.select().from(visitPolicies).where(eq(visitPolicies.projectId, current.projectId));
        if (!policy || !scheduler.staffCapacity) throw new VisitError("Visit schedule is not configured", 409);
        if (action.action === "reschedule") { const slot = slotFor(policy, action.date, action.time); start = slot.start; end = slot.end; status = "reschedule_requested"; }
        else {
          // Check that the stored interval still corresponds to the currently configured slot.
          const local = new Date(start.getTime() + 270 * 60000).toISOString();
          const slot = slotFor(policy, local.slice(0, 10), local.slice(11, 16));
          if (slot.start.getTime() !== start.getTime() || slot.end.getTime() !== end.getTime()) throw new VisitError("Visit no longer matches the current schedule", 409);
          if (action.action === "confirm") status = "confirmed";
        }
        await checkCapacity(tx, policy, start, end, staffId, scheduler.staffCapacity, id);
      } else if (action.action === "cancel") status = "cancelled";
      else if (action.action === "reject") { if (current.status === "confirmed") throw new VisitError("Cancel a confirmed visit instead", 409); status = "rejected"; }
      else if (action.action === "complete") { if (current.status !== "confirmed" || current.startsAt > new Date()) throw new VisitError("Only a started confirmed visit can be completed", 409); status = "completed"; }
      await tx.update(visitAppointments).set({ status, assignedTo: staffId, startsAt: start, endsAt: end, updatedAt: new Date() }).where(eq(visitAppointments.id, id));
      await tx.insert(visitHistory).values({ appointmentId: id, actorId: guard.session.userId, action: action.action, details: { previousStatus: current.status, status, previousStart: current.startsAt.toISOString(), startsAt: start.toISOString(), endsAt: end.toISOString(), previousStaff: current.assignedTo, staff: staffId } });
      return { status };
    });
    await writeAuditLog({ action: `admin.visit.${action.action}`, outcome: "success", ...actor(guard.session), entityType: "visit", entityId: id, request, metadata: { status: result.status } });
    return okResponse({ updated: true, status: result.status });
  } catch (error) {
    if (error instanceof VisitError) return errorResponse(error.message, error.status);
    if (uniqueViolation(error)) return errorResponse("A request for this time already exists", 409);
    return errorResponse("Unable to update visit", 500);
  }
}
