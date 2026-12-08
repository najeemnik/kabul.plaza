import { z } from "zod";
import { isValidDateOnly } from "@/lib/admin/dates";

export const dateSchema = z.string().refine(isValidDateOnly, "Invalid date");
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const visitPolicySchema = z.object({
  projectId: z.number().int().positive(), timezone: z.literal("Asia/Kabul"),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine(values => new Set(values).size === values.length),
  startTime: timeSchema, endTime: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/),
  slotMinutes: z.number().int().min(15).max(120).multipleOf(15), staffCapacity: z.number().int().min(1).max(20), capacity: z.number().int().min(1).max(20), active: z.boolean(),
}).superRefine((value, ctx) => {
  const start = minutes(value.startTime), end = minutes(value.endTime);
  if (start >= end || (end - start) % value.slotMinutes !== 0) ctx.addIssue({ code: "custom", path: ["endTime"], message: "Hours must fit complete slots within one day" });
});
export const visitRequestSchema = z.object({
  project: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9-]+$/),
  unitId: z.number().int().positive().nullable().optional(),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30).regex(/^[+0-9()\s-]+$/).refine(v => { const n = v.replace(/\D/g, "").length; return n >= 6 && n <= 20; }),
  email: z.string().trim().email().max(200).or(z.literal("")).optional(),
  date: dateSchema, time: timeSchema, visitors: z.number().int().min(1).max(20),
  notes: z.string().trim().max(2000).optional(), locale: z.enum(["fa", "en", "ps"]), website: z.string().max(200).optional(),
});
export const tokenSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
export const visitActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm"), assignedTo: z.number().int().positive() }),
  z.object({ action: z.literal("reschedule"), date: dateSchema, time: timeSchema, assignedTo: z.number().int().positive().nullable() }),
  z.object({ action: z.enum(["cancel", "reject", "complete"]) }),
  z.object({ action: z.literal("assign"), assignedTo: z.number().int().positive().nullable() }),
  z.object({ action: z.literal("note"), note: z.string().trim().min(1).max(2000) }),
]);
export function minutes(value: string) { const [h, m] = value.split(":").map(Number); return h * 60 + m; }
export function timeText(value: number) { return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`; }
