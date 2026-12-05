import { and, eq, inArray, lte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { activeSales, customers, installmentPlans, installmentSchedules, paymentReversals, payments, refundReversals, refunds, reservations, saleReversals, scheduleCorrections, sales, siteSettings, unitEvents, units } from "@/lib/db/schema";
import { isValidDateOnly } from "@/lib/admin/dates";
import { sanitizeString } from "@/lib/security";
import { DEFAULT_SETTINGS, safeInstallmentPolicy, type InstallmentPolicy } from "@/lib/settings-config";

export class WorkflowError extends Error {
  constructor(message: string, public status = 409) { super(message); }
}

// All money is expressed in integer minor units (e.g. cents). This limit keeps
// every amount and sum below Number.MAX_SAFE_INTEGER at the API boundary.
export const MAX_MINOR = 100_000_000_000_000;
export function installmentAmounts(total: number, downPayment: number, months: number, policy: InstallmentPolicy = DEFAULT_SETTINGS.installments) {
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(downPayment) || total <= 0 || total > MAX_MINOR ||
      !Number.isInteger(months) || months < policy.minMonths || months > policy.maxMonths ||
      BigInt(downPayment) * BigInt(100) < BigInt(total) * BigInt(policy.minDownPercent) || BigInt(downPayment) * BigInt(100) > BigInt(total) * BigInt(policy.maxDownPercent)) {
    throw new WorkflowError("Invalid installment plan", 400);
  }
  const remainder = total - downPayment;
  // Round half up; the final installment is adjusted so the sum is exact.
  const monthly = Math.floor((remainder + Math.floor(months / 2)) / months);
  const final = remainder - monthly * (months - 1);
  if (final < 0) throw new WorkflowError("Invalid installment plan", 400);
  return { monthly, final };
}

export async function reserveUnit(input: { unitId: number; name: string; phone: string; email?: string; expiresAt: string }, actorId: number) {
  const expiry = new Date(input.expiresAt);
  if (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now()) throw new WorkflowError("Expiry must be in the future", 400);
  const db = await getDb();
  return db.transaction(async tx => {
    // All unit mutations lock the same row first. This lock serializes competing
    // reservations, conversions, expiry and edits on real PostgreSQL.
    const [unit] = await tx.select().from(units).where(eq(units.id, input.unitId)).for("update");
    if (!unit || unit.archivedAt) throw new WorkflowError("Unit not found", 404);
    const active = await tx.select().from(reservations).where(and(eq(reservations.unitId, unit.id), inArray(reservations.status, ["pending", "confirmed"])));
    if (active.length && active[0].expiresAt <= new Date()) {
      await tx.update(reservations).set({ status: "expired", updatedAt: new Date() }).where(eq(reservations.id, active[0].id));
      await tx.insert(unitEvents).values({ unitId: unit.id, actorId, kind: "reservation.expired", details: { reservationId: active[0].id } });
      if (unit.status !== "reserved") throw new WorkflowError("Inconsistent unit status");
    } else if (unit.status !== "available" || active.length) {
      throw new WorkflowError("Unit is not available");
    }
    const [customer] = await tx.insert(customers).values({ name: sanitizeString(input.name), phone: sanitizeString(input.phone), email: input.email ? sanitizeString(input.email).toLowerCase() : null }).returning();
    const [reservation] = await tx.insert(reservations).values({ unitId: unit.id, customerId: customer.id, assignedTo: actorId, expiresAt: expiry }).returning();
    await tx.update(units).set({ status: "reserved", updatedAt: new Date() }).where(eq(units.id, unit.id));
    await tx.insert(unitEvents).values({ unitId: unit.id, actorId, kind: "reservation.created", details: { reservationId: reservation.id, from: unit.status, to: "reserved", expiresAt: expiry.toISOString() } });
    return { id: reservation.id };
  });
}

export async function updateReservation(id: number, action: "confirm" | "cancel" | "expire", actorId: number | null) {
  const db = await getDb();
  return db.transaction(async tx => {
    const [candidate] = await tx.select({ unitId: reservations.unitId }).from(reservations).where(eq(reservations.id, id));
    if (!candidate) throw new WorkflowError("Reservation not found", 404);
    const [unit] = await tx.select().from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [reservation] = await tx.select().from(reservations).where(eq(reservations.id, id)).for("update");
    if (!unit || !reservation || unit.status !== "reserved" || !["pending", "confirmed"].includes(reservation.status)) throw new WorkflowError("Reservation is no longer active");
    const expired = reservation.expiresAt <= new Date();
    if (action === "confirm" && (expired || reservation.status !== "pending")) throw new WorkflowError("Reservation cannot be confirmed");
    if (action === "expire" && !expired) throw new WorkflowError("Reservation has not expired");
    const status = action === "confirm" ? "confirmed" : action === "cancel" ? "cancelled" : "expired";
    await tx.update(reservations).set({ status, updatedAt: new Date() }).where(eq(reservations.id, id));
    if (action !== "confirm") await tx.update(units).set({ status: "available", updatedAt: new Date() }).where(eq(units.id, unit.id));
    await tx.insert(unitEvents).values({ unitId: unit.id, actorId, kind: `reservation.${status}`, details: { reservationId: id, from: reservation.status, to: status } });
    return { status };
  });
}

export async function convertReservation(input: { id: number; amountMinor: number; currency: string; contractReference: string; downPaymentMinor: number; months: number; firstDueDate: string }, actorId: number) {
  if (!isValidDateOnly(input.firstDueDate)) throw new WorkflowError("Invalid first installment date", 400);
  const db = await getDb();
  return db.transaction(async tx => {
    const [setting] = await tx.select().from(siteSettings).where(eq(siteSettings.key, "installments"));
    const amounts = installmentAmounts(input.amountMinor, input.downPaymentMinor, input.months, safeInstallmentPolicy(setting?.value));
    const [candidate] = await tx.select({ unitId: reservations.unitId }).from(reservations).where(eq(reservations.id, input.id));
    if (!candidate) throw new WorkflowError("Reservation not found", 404);
    const [unit] = await tx.select().from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [reservation] = await tx.select().from(reservations).where(eq(reservations.id, input.id)).for("update");
    if (!unit || !reservation || unit.status !== "reserved" || reservation.status !== "confirmed" || reservation.expiresAt <= new Date()) throw new WorkflowError("Confirmed, unexpired reservation required");
    const now = new Date();
    const [sale] = await tx.insert(sales).values({ unitId: unit.id, reservationId: reservation.id, customerId: reservation.customerId, employeeId: actorId, amountMinor: input.amountMinor, currency: input.currency, contractReference: sanitizeString(input.contractReference), soldAt: now }).returning();
    await tx.insert(installmentPlans).values({ saleId: sale.id, downPaymentMinor: input.downPaymentMinor, months: input.months, monthlyMinor: amounts.monthly, finalMinor: amounts.final });
    await tx.insert(installmentSchedules).values({ saleId: sale.id, firstDueDate: input.firstDueDate, createdBy: actorId });
    await tx.insert(activeSales).values({ unitId: unit.id, saleId: sale.id });
    await tx.update(reservations).set({ status: "converted", updatedAt: now }).where(eq(reservations.id, reservation.id));
    // Legacy report column represents whole major units only. Fractional prices
    // remain authoritative in sales.amount_minor, never silently rounded here.
    await tx.update(units).set({ status: "sold", soldAt: now, salePrice: input.amountMinor % 100 === 0 ? input.amountMinor / 100 : null, updatedAt: now }).where(eq(units.id, unit.id));
    await tx.insert(unitEvents).values({ unitId: unit.id, actorId, kind: "sale.created", details: { saleId: sale.id, reservationId: reservation.id, amountMinor: input.amountMinor, currency: input.currency, from: "reserved", to: "sold" } });
    return { id: sale.id, ...amounts };
  });
}

export async function recordPayment(input: { saleId: number; amountMinor: number; method: string; reference: string; paidAt: string }, actorId: number) {
  const db = await getDb();
  return db.transaction(async tx => {
    const [candidate] = await tx.select({ unitId: sales.unitId }).from(sales).where(eq(sales.id, input.saleId));
    if (!candidate) throw new WorkflowError("Sale not found", 404);
    await tx.select({ id: units.id }).from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [sale] = await tx.select().from(sales).where(eq(sales.id, input.saleId)).for("update");
    if (!sale) throw new WorkflowError("Sale not found", 404);
    const [active] = await tx.select().from(activeSales).where(eq(activeSales.saleId, sale.id));
    if (!active) throw new WorkflowError("Sale is reversed");
    const [totals] = await tx.select({ total: sql<string>`coalesce(sum(${payments.amountMinor}), 0)` }).from(payments).leftJoin(paymentReversals, eq(paymentReversals.paymentId, payments.id)).where(and(eq(payments.saleId, sale.id), sql`${paymentReversals.id} is null`));
    const [refunded] = await tx.select({ total: sql<string>`coalesce(sum(${refunds.amountMinor}), 0)` }).from(refunds).leftJoin(refundReversals, eq(refundReversals.refundId, refunds.id)).where(and(eq(refunds.saleId, sale.id), sql`${refundReversals.id} is null`));
    const net = BigInt(totals.total) - BigInt(refunded.total);
    if (net < BigInt(0) || net > BigInt(sale.amountMinor) || net + BigInt(input.amountMinor) > BigInt(sale.amountMinor)) throw new WorkflowError("Payment exceeds outstanding balance");
    const [payment] = await tx.insert(payments).values({ saleId: sale.id, amountMinor: input.amountMinor, method: sanitizeString(input.method), reference: sanitizeString(input.reference), paidAt: new Date(input.paidAt), createdBy: actorId }).returning();
    await tx.insert(unitEvents).values({ unitId: sale.unitId, actorId, kind: "payment.recorded", details: { saleId: sale.id, paymentId: payment.id, amountMinor: input.amountMinor, currency: sale.currency } });
    return { id: payment.id, outstandingMinor: Number(BigInt(sale.amountMinor) - net - BigInt(input.amountMinor)) };
  });
}

export async function listExpiredReservationIds(limit = 100) {
  const db = await getDb();
  return db.select({ id: reservations.id }).from(reservations).where(and(inArray(reservations.status, ["pending", "confirmed"]), lte(reservations.expiresAt, new Date()))).limit(limit);
}

export async function setSchedule(saleId: number, firstDueDate: string, actorId: number) {
  if (!isValidDateOnly(firstDueDate)) throw new WorkflowError("Invalid first installment date", 400);
  const db = await getDb();
  return db.transaction(async tx => {
    const [candidate] = await tx.select({ unitId: sales.unitId }).from(sales).where(eq(sales.id, saleId));
    if (!candidate) throw new WorkflowError("Sale not found", 404);
    await tx.select({ id: units.id }).from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [sale] = await tx.select().from(sales).where(eq(sales.id, saleId)).for("update");
    if (!sale) throw new WorkflowError("Sale not found", 404);
    const [active] = await tx.select().from(activeSales).where(eq(activeSales.saleId, sale.id));
    const [plan] = await tx.select().from(installmentPlans).where(eq(installmentPlans.saleId, sale.id));
    if (!active || !plan) throw new WorkflowError("Active installment plan required");
    const [existing] = await tx.select().from(installmentSchedules).where(eq(installmentSchedules.saleId, sale.id));
    if (existing) throw new WorkflowError("Schedule already exists");
    await tx.insert(installmentSchedules).values({ saleId: sale.id, firstDueDate, createdBy: actorId });
    await tx.insert(unitEvents).values({ unitId: sale.unitId, actorId, kind: "schedule.created", details: { saleId, firstDueDate } });
  });
}

export async function reversePayment(paymentId: number, reason: string, actorId: number) {
  const db = await getDb();
  return db.transaction(async tx => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId));
    if (!payment) throw new WorkflowError("Payment not found", 404);
    const [candidate] = await tx.select({ unitId: sales.unitId }).from(sales).where(eq(sales.id, payment.saleId));
    if (!candidate) throw new WorkflowError("Sale not found", 404);
    await tx.select({ id: units.id }).from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [sale] = await tx.select().from(sales).where(eq(sales.id, payment.saleId)).for("update");
    const [active] = await tx.select().from(activeSales).where(eq(activeSales.saleId, payment.saleId));
    if (!sale || !active) throw new WorkflowError("Sale is not active");
    const [prior] = await tx.select().from(paymentReversals).where(eq(paymentReversals.paymentId, paymentId));
    if (prior) throw new WorkflowError("Payment already reversed");
    const [totals] = await tx.select({ total: sql<string>`coalesce(sum(${payments.amountMinor}), 0)` }).from(payments).leftJoin(paymentReversals, eq(paymentReversals.paymentId, payments.id)).where(and(eq(payments.saleId, sale.id), sql`${paymentReversals.id} is null`));
    const [refunded] = await tx.select({ total: sql<string>`coalesce(sum(${refunds.amountMinor}), 0)` }).from(refunds).leftJoin(refundReversals, eq(refundReversals.refundId, refunds.id)).where(and(eq(refunds.saleId, sale.id), sql`${refundReversals.id} is null`));
    if (BigInt(totals.total) - BigInt(payment.amountMinor) < BigInt(refunded.total)) throw new WorkflowError("Correction would exceed the remaining recorded receipts");
    await tx.insert(paymentReversals).values({ paymentId, reason, createdBy: actorId });
    await tx.insert(unitEvents).values({ unitId: sale.unitId, actorId, kind: "payment.reversed", details: { saleId: sale.id, paymentId, amountMinor: payment.amountMinor, currency: sale.currency, reason } });
  });
}

export async function recordRefund(input: { saleId: number; amountMinor: number; method: string; reference: string; paidAt: string; reason: string }, actorId: number) {
  const db = await getDb();
  return db.transaction(async tx => {
    const [candidate] = await tx.select({ unitId: sales.unitId }).from(sales).where(eq(sales.id, input.saleId));
    if (!candidate) throw new WorkflowError("Sale not found", 404);
    await tx.select({ id: units.id }).from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [sale] = await tx.select().from(sales).where(eq(sales.id, input.saleId)).for("update");
    const [active] = await tx.select().from(activeSales).where(eq(activeSales.saleId, input.saleId));
    if (!sale || !active) throw new WorkflowError("Sale is not active");
    const [received] = await tx.select({ total: sql<string>`coalesce(sum(${payments.amountMinor}), 0)` }).from(payments).leftJoin(paymentReversals, eq(paymentReversals.paymentId, payments.id)).where(and(eq(payments.saleId, sale.id), sql`${paymentReversals.id} is null`));
    const [refunded] = await tx.select({ total: sql<string>`coalesce(sum(${refunds.amountMinor}), 0)` }).from(refunds).leftJoin(refundReversals, eq(refundReversals.refundId, refunds.id)).where(and(eq(refunds.saleId, sale.id), sql`${refundReversals.id} is null`));
    const net = BigInt(received.total) - BigInt(refunded.total);
    if (net < BigInt(0) || BigInt(input.amountMinor) > net) throw new WorkflowError("Refund exceeds recorded net receipts");
    const [refund] = await tx.insert(refunds).values({ saleId: sale.id, amountMinor: input.amountMinor, paidAt: new Date(input.paidAt), method: input.method, reference: sanitizeString(input.reference), reason: sanitizeString(input.reason), createdBy: actorId }).returning();
    await tx.insert(unitEvents).values({ unitId: sale.unitId, actorId, kind: "refund.recorded", details: { saleId: sale.id, refundId: refund.id, amountMinor: input.amountMinor, currency: sale.currency } });
    return { id: refund.id };
  });
}

export async function correctSchedule(saleId: number, firstDueDate: string, reason: string, actorId: number) {
  if (!isValidDateOnly(firstDueDate) || firstDueDate < "1900-01-01" || firstDueDate > "9996-12-31") throw new WorkflowError("Invalid date", 400);
  const db = await getDb();
  return db.transaction(async tx => {
    const [candidate] = await tx.select({ unitId: sales.unitId }).from(sales).where(eq(sales.id, saleId));
    if (!candidate) throw new WorkflowError("Sale not found", 404);
    await tx.select({ id: units.id }).from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [sale] = await tx.select().from(sales).where(eq(sales.id, saleId)).for("update");
    const [active] = await tx.select().from(activeSales).where(eq(activeSales.saleId, saleId));
    const [schedule] = await tx.select().from(installmentSchedules).where(eq(installmentSchedules.saleId, saleId));
    if (!sale || !active || !schedule) throw new WorkflowError("Active schedule required");
    await tx.insert(scheduleCorrections).values({ saleId, firstDueDate, reason, createdBy: actorId });
    await tx.insert(unitEvents).values({ unitId: sale.unitId, actorId, kind: "schedule.corrected", details: { saleId, firstDueDate, reason } });
  });
}

export async function reverseRefund(refundId: number, reason: string, actorId: number) {
  const db = await getDb();
  return db.transaction(async tx => {
    const [refund] = await tx.select().from(refunds).where(eq(refunds.id, refundId));
    if (!refund) throw new WorkflowError("Refund not found", 404);
    const [candidate] = await tx.select({ unitId: sales.unitId }).from(sales).where(eq(sales.id, refund.saleId));
    if (!candidate) throw new WorkflowError("Sale not found", 404);
    await tx.select({ id: units.id }).from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [sale] = await tx.select().from(sales).where(eq(sales.id, refund.saleId)).for("update");
    const [active] = await tx.select().from(activeSales).where(eq(activeSales.saleId, refund.saleId));
    if (!sale || !active) throw new WorkflowError("Sale is not active");
    const [prior] = await tx.select().from(refundReversals).where(eq(refundReversals.refundId, refundId));
    if (prior) throw new WorkflowError("Refund already corrected");
    const [received] = await tx.select({ total: sql<string>`coalesce(sum(${payments.amountMinor}), 0)` }).from(payments).leftJoin(paymentReversals, eq(paymentReversals.paymentId, payments.id)).where(and(eq(payments.saleId, sale.id), sql`${paymentReversals.id} is null`));
    const [refunded] = await tx.select({ total: sql<string>`coalesce(sum(${refunds.amountMinor}), 0)` }).from(refunds).leftJoin(refundReversals, eq(refundReversals.refundId, refunds.id)).where(and(eq(refunds.saleId, sale.id), sql`${refundReversals.id} is null`));
    if (BigInt(received.total) - BigInt(refunded.total) + BigInt(refund.amountMinor) > BigInt(sale.amountMinor)) throw new WorkflowError("Correction would exceed the sale amount");
    await tx.insert(refundReversals).values({ refundId, reason, createdBy: actorId });
    await tx.insert(unitEvents).values({ unitId: sale.unitId, actorId, kind: "refund.reversed", details: { saleId: sale.id, refundId, amountMinor: refund.amountMinor, currency: sale.currency, reason } });
  });
}

export async function reverseSale(saleId: number, reason: string, actorId: number) {
  const db = await getDb();
  return db.transaction(async tx => {
    const [candidate] = await tx.select({ unitId: sales.unitId }).from(sales).where(eq(sales.id, saleId));
    if (!candidate) throw new WorkflowError("Sale not found", 404);
    const [unit] = await tx.select().from(units).where(eq(units.id, candidate.unitId)).for("update");
    const [sale] = await tx.select().from(sales).where(eq(sales.id, saleId)).for("update");
    const [active] = await tx.select().from(activeSales).where(eq(activeSales.saleId, saleId));
    if (!unit || !sale || !active || unit.status !== "sold") throw new WorkflowError("Sale is not active");
    const [totals] = await tx.select({ total: sql<string>`coalesce(sum(${payments.amountMinor}), 0)` }).from(payments).leftJoin(paymentReversals, eq(paymentReversals.paymentId, payments.id)).where(and(eq(payments.saleId, saleId), sql`${paymentReversals.id} is null`));
    const [refunded] = await tx.select({ total: sql<string>`coalesce(sum(${refunds.amountMinor}), 0)` }).from(refunds).leftJoin(refundReversals, eq(refundReversals.refundId, refunds.id)).where(and(eq(refunds.saleId, saleId), sql`${refundReversals.id} is null`));
    if (BigInt(totals.total) - BigInt(refunded.total) !== BigInt(0)) throw new WorkflowError("Resolve all recorded payments before reversing the sale");
    await tx.insert(saleReversals).values({ saleId, reason, createdBy: actorId });
    await tx.delete(activeSales).where(eq(activeSales.saleId, saleId));
    // A human must explicitly release the unit after contractual reconciliation.
    await tx.update(units).set({ status: "unavailable", salePrice: null, soldAt: null, updatedAt: new Date() }).where(eq(units.id, unit.id));
    await tx.insert(unitEvents).values({ unitId: unit.id, actorId, kind: "sale.reversed", details: { saleId, reason, to: "unavailable" } });
  });
}

export async function expireDueReservations(limit = 100, actorId: number | null = null): Promise<{ expired: number; batchSize: number }> {
  const expired = await listExpiredReservationIds(limit);
  let count = 0;
  for (const item of expired) {
    try { await updateReservation(item.id, "expire", actorId); count++; }
    catch (error) { if (!(error instanceof WorkflowError) || error.status !== 409) throw error; }
  }
  return { expired: count, batchSize: expired.length };
}
