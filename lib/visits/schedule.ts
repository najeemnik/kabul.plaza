import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import { startOfKabulDate, isValidDateOnly, kabulDateOnly } from "@/lib/admin/dates";
import { getDb } from "@/lib/db";
import { visitAppointments, visitPolicies, visitSchedulerLock } from "@/lib/db/schema";
import { minutes, timeText } from "./schema";

type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0];
type Policy = typeof visitPolicies.$inferSelect;
export class VisitError extends Error { constructor(message: string, public status = 400) { super(message); } }
export async function lockScheduler(tx: Tx) {
  const [row] = await tx.select().from(visitSchedulerLock).where(eq(visitSchedulerLock.id, 1)).for("update");
  if (!row) throw new VisitError("Scheduler is not initialized", 503);
  return row;
}
export function validDate(date: string, now = new Date()) {
  if (!isValidDateOnly(date)) return false;
  const day = startOfKabulDate(date).getTime();
  const today = startOfKabulDate(kabulDateOnly(now)).getTime();
  return day >= today && day <= today + 90 * 86400000;
}
export function slotFor(policy: Policy, date: string, time: string, now = new Date()) {
  if (!policy.active || !validDate(date, now)) throw new VisitError("Slot unavailable", 409);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const minute = minutes(time);
  if (!policy.weekdays.includes(weekday) || minute < policy.startMinutes || minute + policy.slotMinutes > policy.endMinutes || (minute - policy.startMinutes) % policy.slotMinutes !== 0) throw new VisitError("Slot unavailable", 409);
  const start = new Date(`${date}T${time}:00+04:30`);
  if (!Number.isFinite(start.getTime()) || start.getTime() <= now.getTime()) throw new VisitError("Slot unavailable", 409);
  return { start, end: new Date(start.getTime() + policy.slotMinutes * 60000) };
}
export async function checkCapacity(tx: Tx, policy: Policy, start: Date, end: Date, staffId: number | null, staffCapacity: number, excludeId?: number) {
  const constraints = [eq(visitAppointments.status, "confirmed"), lt(visitAppointments.startsAt, end), gt(visitAppointments.endsAt, start)];
  if (excludeId) constraints.push(ne(visitAppointments.id, excludeId));
  const [project] = await tx.select({ count: sql<number>`count(*)::int` }).from(visitAppointments).where(and(...constraints, eq(visitAppointments.projectId, policy.projectId)));
  if (Number(project.count) >= policy.capacity) throw new VisitError("Project capacity reached", 409);
  if (staffId) {
    const [staff] = await tx.select({ count: sql<number>`count(*)::int` }).from(visitAppointments).where(and(...constraints, eq(visitAppointments.assignedTo, staffId)));
    if (Number(staff.count) >= staffCapacity) throw new VisitError("Staff already has a conflicting visit", 409);
  }
}
export async function availableSlots(policy: Policy, date: string, confirmed: { startsAt: Date; endsAt: Date }[], now = new Date()) {
  if (!policy.active || !validDate(date, now) || !policy.weekdays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) return [];
  const result = [];
  for (let value = policy.startMinutes; value + policy.slotMinutes <= policy.endMinutes; value += policy.slotMinutes) {
    const time = timeText(value);
    try {
      const slot = slotFor(policy, date, time, now);
      const overlap = confirmed.filter(row => row.startsAt < slot.end && row.endsAt > slot.start).length;
      if (overlap < policy.capacity) result.push({ time, startsAt: slot.start.toISOString() });
    } catch { /* expired slot */ }
  }
  return result;
}
export function uniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current && typeof current === "object"; depth++) {
    const value = current as { code?: unknown; message?: unknown; cause?: unknown };
    if (value.code === "23505" || (typeof value.message === "string" && /unique constraint|duplicate key/i.test(value.message))) return true;
    current = value.cause;
  }
  return false;
}
