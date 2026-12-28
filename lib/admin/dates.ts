/** Kabul Plaza operates on Afghanistan Time (UTC+04:30, no DST). */
export const KABUL_OFFSET_MINUTES = 4 * 60 + 30;
const OFFSET_MS = KABUL_OFFSET_MINUTES * 60 * 1000;

export function kabulNowParts(date = new Date()) {
  const shifted = new Date(date.getTime() + OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
  };
}

export function startOfKabulDay(date = new Date()): Date {
  const { year, month, day } = kabulNowParts(date);
  return new Date(Date.UTC(year, month, day) - OFFSET_MS);
}

export function startOfKabulDate(value: string): Date {
  return new Date(`${value}T00:00:00.000+04:30`);
}

export function endOfKabulDate(value: string): Date {
  return new Date(`${value}T23:59:59.999+04:30`);
}

export function kabulDateKey(date: Date, period: "daily" | "monthly" = "daily"): string {
  const shifted = new Date(date.getTime() + OFFSET_MS).toISOString();
  return period === "monthly" ? shifted.slice(0, 7) : shifted.slice(0, 10);
}

export function kabulDateOnly(date: Date): string {
  return kabulDateKey(date, "daily");
}

export function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
