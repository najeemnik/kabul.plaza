import { asc, desc, eq, inArray } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { activeSales, customers, installmentPlans, installmentSchedules, paymentReversals, payments, refundReversals, refunds, reservations, saleReversals, sales, scheduleCorrections, unitEvents, units } from "@/lib/db/schema";
import { isValidDateOnly } from "@/lib/admin/dates";
import { scheduleView } from "@/lib/sales/schedule";
import { hasPermission } from "@/lib/rbac";
import { errorResponse, okResponse, parseJsonBody, sanitizeString } from "@/lib/security";
import { convertReservation, correctSchedule, expireDueReservations, MAX_MINOR, recordPayment, recordRefund, reserveUnit, reversePayment, reverseRefund, reverseSale, setSchedule, updateReservation, WorkflowError } from "@/lib/sales/workflow";

const id = z.number().int().positive().max(2147483647);
const minor = z.number().int().positive().max(MAX_MINOR);
const dateOnly = z.string().refine(value => isValidDateOnly(value) && value >= "1900-01-01" && value <= "9996-12-31");
const reason = z.string().trim().min(5).max(500).refine(value => sanitizeString(value).trim().length >= 5);
const iso = z.string().datetime({ offset: true });
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reserve"), unitId: id, name: z.string().trim().min(2).max(120).refine(value => sanitizeString(value).trim().length >= 2), phone: z.string().trim().min(5).max(30).regex(/^[+0-9()\s-]+$/), email: z.string().trim().email().max(200).optional().or(z.literal("")), expiresAt: iso }).strict(),
  z.object({ action: z.enum(["confirm", "cancel", "expire"]), id }).strict(),
  z.object({ action: z.literal("convert"), id, amountMinor: minor, currency: z.enum(["USD", "AFN", "EUR"]), contractReference: z.string().trim().min(1).max(120).refine(value => sanitizeString(value).trim().length > 0), downPaymentMinor: minor, months: z.number().int().min(6).max(36), firstDueDate: dateOnly }).strict(),
  z.object({ action: z.literal("payment"), saleId: id, amountMinor: minor, method: z.enum(["cash", "bank", "other"]), reference: z.string().trim().min(1).max(120).refine(value => sanitizeString(value).trim().length > 0), paidAt: iso }).strict(),
  z.object({ action: z.literal("expireDue") }).strict(),
  z.object({ action: z.literal("schedule"), saleId: id, firstDueDate: dateOnly }).strict(),
  z.object({ action: z.literal("refund"), saleId: id, amountMinor: minor, method: z.enum(["cash", "bank", "other"]), reference: z.string().trim().min(1).max(120).refine(value => sanitizeString(value).trim().length > 0), paidAt: iso, reason }).strict(),
  z.object({ action: z.literal("correctSchedule"), saleId: id, firstDueDate: dateOnly, reason }).strict(),
  z.object({ action: z.literal("reverseRefund"), refundId: id, reason }).strict(),
  z.object({ action: z.literal("reversePayment"), paymentId: id, reason }).strict(),
  z.object({ action: z.literal("reverseSale"), saleId: id, reason }).strict(),
]);

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "sales:read");
  if (!guard.ok) return guard.response;
  if (!hasPermission(guard.session.role, "payments:read")) return errorResponse("Permission denied", 403);
  const parsed = z.coerce.number().int().positive().max(2147483647).safeParse(request.nextUrl.searchParams.get("unitId"));
  if (!parsed.success) return errorResponse("Invalid unit", 400);
  try {
    const db = await getDb();
    const payload = await db.transaction(async tx => {
      const [lockedUnit] = await tx.select({ id: units.id }).from(units).where(eq(units.id, parsed.data)).for("update");
      if (!lockedUnit) throw new WorkflowError("Unit not found", 404);
      const [active] = await tx.select().from(activeSales).where(eq(activeSales.unitId, parsed.data));
      // Lock order is unit then sale, matching sale reversal. Payment writers
      // only lock the sale and are serialized with this consistent read.
      if (active) await tx.select({ id: sales.id }).from(sales).where(eq(sales.id, active.saleId)).for("update");
      const history = await tx.select().from(unitEvents).where(eq(unitEvents.unitId, parsed.data)).orderBy(asc(unitEvents.id));
      const bookings = await tx.select({ reservation: reservations, customer: customers }).from(reservations).innerJoin(customers, eq(customers.id, reservations.customerId)).where(eq(reservations.unitId, parsed.data)).orderBy(asc(reservations.id));
      const transactions = await tx.select({ sale: sales, plan: installmentPlans, schedule: installmentSchedules, active: activeSales, reversal: saleReversals }).from(sales).leftJoin(installmentPlans, eq(installmentPlans.saleId, sales.id)).leftJoin(installmentSchedules, eq(installmentSchedules.saleId, sales.id)).leftJoin(activeSales, eq(activeSales.saleId, sales.id)).leftJoin(saleReversals, eq(saleReversals.saleId, sales.id)).where(eq(sales.unitId, parsed.data)).orderBy(desc(sales.id));
      const current = transactions.find(item => item.active);
      const saleId = current?.sale.id;
      const allEntries = transactions.length ? await tx.select({ payment: payments, reversal: paymentReversals }).from(payments).leftJoin(paymentReversals, eq(paymentReversals.paymentId, payments.id)).where(inArray(payments.saleId, transactions.map(item => item.sale.id))).orderBy(asc(payments.id)) : [];
      const allRefunds = transactions.length ? await tx.select({ refund: refunds, reversal: refundReversals }).from(refunds).leftJoin(refundReversals, eq(refundReversals.refundId, refunds.id)).where(inArray(refunds.saleId, transactions.map(item => item.sale.id))).orderBy(asc(refunds.id)) : [];
      const corrections = transactions.length ? await tx.select().from(scheduleCorrections).where(inArray(scheduleCorrections.saleId, transactions.map(item => item.sale.id))).orderBy(asc(scheduleCorrections.id)) : [];
      const entries = allEntries.filter(item => item.payment.saleId === saleId);
      const currentRefunds = allRefunds.filter(item => item.refund.saleId === saleId);
      const netPaid = entries.reduce((sum, item) => sum + (item.reversal ? BigInt(0) : BigInt(item.payment.amountMinor)), BigInt(0)) - currentRefunds.reduce((sum, item) => sum + (item.reversal ? BigInt(0) : BigInt(item.refund.amountMinor)), BigInt(0));
      if (netPaid < BigInt(0) || netPaid > BigInt(current?.sale.amountMinor ?? 0)) throw new WorkflowError("Inconsistent payment ledger");
      const totalPaid = Number(netPaid);
      const schedule = current?.plan && current.schedule ? scheduleView(current.plan, corrections.filter(item => item.saleId === saleId).at(-1)?.firstDueDate ?? current.schedule.firstDueDate, totalPaid) : null;
      return { reservations: bookings, sales: current ? [current] : [], saleHistory: transactions.map(item => ({ ...item, payments: allEntries.filter(entry => entry.payment.saleId === item.sale.id), refunds: allRefunds.filter(entry => entry.refund.saleId === item.sale.id), scheduleCorrections: corrections.filter(entry => entry.saleId === item.sale.id) })), refunds: currentRefunds.map(item => ({ ...item.refund, reversal: item.reversal })), scheduleCorrections: corrections.filter(item => item.saleId === saleId), payments: entries.map(item => ({ ...item.payment, reversal: item.reversal })), schedule, history, outstandingMinor: current ? current.sale.amountMinor - totalPaid : null };
    });
    await writeAuditLog({ action: "admin.sales.read", outcome: "success", ...actor(guard.session), entityType: "unit", entityId: parsed.data, request });
    const response = okResponse(payload);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) { if (error instanceof WorkflowError && error.status === 404) return errorResponse(error.message, 404); return errorResponse("Unable to load sales history", 500); }
}

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request, 20_000);
  if (!body.ok) return body.response;
  const parsed = actionSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);
  const data = parsed.data;
  const guard = await guardApi(request, data.action === "correctSchedule" || data.action === "reverseRefund" || data.action === "refund" || data.action === "reversePayment" || data.action === "reverseSale" ? "financial:reverse" : data.action === "payment" ? "payments:write" : "sales:write", { mutation: true });
  if (!guard.ok) return guard.response;
  try {
    let result: unknown;
    if (data.action === "reserve") result = await reserveUnit(data, guard.session.userId);
    else if (data.action === "confirm" || data.action === "cancel" || data.action === "expire") result = await updateReservation(data.id, data.action, guard.session.userId);
    else if (data.action === "convert") result = await convertReservation(data, guard.session.userId);
    else if (data.action === "payment") result = await recordPayment(data, guard.session.userId);
    else if (data.action === "schedule") result = await setSchedule(data.saleId, data.firstDueDate, guard.session.userId);
    else if (data.action === "correctSchedule") result = await correctSchedule(data.saleId, data.firstDueDate, sanitizeString(data.reason), guard.session.userId);
    else if (data.action === "reverseRefund") result = await reverseRefund(data.refundId, sanitizeString(data.reason), guard.session.userId);
    else if (data.action === "refund") result = await recordRefund(data, guard.session.userId);
    else if (data.action === "reversePayment") result = await reversePayment(data.paymentId, sanitizeString(data.reason), guard.session.userId);
    else if (data.action === "reverseSale") result = await reverseSale(data.saleId, sanitizeString(data.reason), guard.session.userId);
    else result = await expireDueReservations(100, guard.session.userId);
    return okResponse({ result });
  } catch (error) {
    if (error instanceof WorkflowError) return errorResponse(error.message, error.status);
    // Do not return driver messages, which may contain personal information.
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    if (code === "23505" || (error instanceof Error && /unique constraint|duplicate key/i.test(error.message))) return errorResponse("Duplicate or conflicting record", 409);
    return errorResponse("Unable to complete operation", 500);
  }
}
