import { isValidDateOnly, kabulDateOnly } from "@/lib/admin/dates";

/** Gregorian monthly dates anchored to the agreed day. Short months clamp to
 * their last day; subsequent months return to the original day. */
export function addCalendarMonths(firstDate: string, offset: number): string {
  if ((!isValidDateOnly(firstDate) || firstDate < "1900-01-01" || firstDate > "9996-12-31") || !Number.isInteger(offset) || offset < 0 || offset > 35) throw new Error("Invalid schedule date");
  const [year, month, day] = firstDate.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + offset, 1));
  const y = first.getUTCFullYear(), m = first.getUTCMonth();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, last));
  return first.toISOString().slice(0, 10);
}

/** Allocate received net payments to the down payment first, then installments
 * chronologically. This is a derived view, not a claim about bank settlement. */
export function scheduleView(plan: { downPaymentMinor: number; months: number; monthlyMinor: number; finalMinor: number }, firstDueDate: string, netPaid: number, now = new Date()) {
  if (!Number.isSafeInteger(netPaid) || netPaid < 0) throw new Error("Invalid net payments");
  let remaining = Math.max(0, netPaid - plan.downPaymentMinor);
  const today = kabulDateOnly(now);
  return Array.from({ length: plan.months }, (_, index) => {
    const amountMinor = index === plan.months - 1 ? plan.finalMinor : plan.monthlyMinor;
    const paidMinor = Math.min(amountMinor, remaining);
    remaining -= paidMinor;
    const dueDate = addCalendarMonths(firstDueDate, index);
    const status = paidMinor >= amountMinor ? "paid" : dueDate < today ? "overdue" : paidMinor > 0 ? "partial" : "pending";
    return { number: index + 1, dueDate, amountMinor, paidMinor, status };
  });
}
