import { and, asc, eq, gte, isNull, lte, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { activeSales, projects, sales, units } from "@/lib/db/schema";
import { getPublicSettings } from "@/lib/public-settings";
import type { CurrencySettings } from "@/lib/settings-config";
import { endOfKabulDate, isValidDateOnly, kabulDateKey, kabulDateOnly, startOfKabulDate } from "./dates";
import { listInquiries } from "./inquiries";

export const ReportQuerySchema = z.object({
  type: z.enum(["sales", "inquiries", "projects", "units"]).default("sales"),
  period: z.enum(["daily", "monthly"]).default("daily"),
  projectId: z.coerce.number().int().positive().optional(),
  status: z.string().trim().max(40).optional(),
  from: z.string().refine(isValidDateOnly, "Invalid calendar date").optional(),
  to: z.string().refine(isValidDateOnly, "Invalid calendar date").optional(),
  locale: z.enum(["fa", "en", "ps"]).default("fa"),
});

export type ReportQuery = z.infer<typeof ReportQuerySchema>;
export type ReportRow = Record<string, string | number | null>;

export interface ReportResult {
  type: ReportQuery["type"];
  period: ReportQuery["period"];
  title: string;
  columns: { key: string; label: string; width?: number }[];
  rows: ReportRow[];
  groups: { period: string; count: number; amount: number }[];
  summary: Record<string, number>;
  currency: CurrencySettings;
}

const LABELS = {
  en: {
    sales: "Sales report",
    inquiries: "Inquiries report",
    projects: "Project progress report",
    units: "Unit status report",
    code: "Code",
    project: "Project",
    unit: "Unit",
    floor: "Floor",
    area: "Area (m²)",
    status: "Status",
    salePrice: "Recorded sale price",
    soldAt: "Sale date",
    customer: "Customer",
    type: "Type",
    phone: "Phone",
    createdAt: "Date",
    progress: "Progress %",
    available: "Available",
    reserved: "Reserved",
    sold: "Sold",
    totalUnits: "Total units",
    name: "Name",
  },
  fa: {
    sales: "گزارش فروش",
    inquiries: "گزارش درخواست‌ها",
    projects: "گزارش پیشرفت پروژه‌ها",
    units: "گزارش وضعیت واحدها",
    code: "کود",
    project: "پروژه",
    unit: "واحد",
    floor: "طبقه",
    area: "مساحت (م²)",
    status: "وضعیت",
    salePrice: "مبلغ ثبت‌شده فروش",
    soldAt: "تاریخ فروش",
    customer: "مشتری",
    type: "نوع",
    phone: "تلیفون",
    createdAt: "تاریخ",
    progress: "پیشرفت ٪",
    available: "موجود",
    reserved: "ذخیره‌شده",
    sold: "فروخته‌شده",
    totalUnits: "مجموع واحدها",
    name: "نام",
  },
  ps: {
    sales: "د پلور راپور",
    inquiries: "د غوښتنو راپور",
    projects: "د پروژو د پرمختګ راپور",
    units: "د واحدونو د حالت راپور",
    code: "کوډ",
    project: "پروژه",
    unit: "واحد",
    floor: "پوړ",
    area: "مساحه (م²)",
    status: "حالت",
    salePrice: "د پلور ثبت شوی قیمت",
    soldAt: "د پلور نېټه",
    customer: "پیرودونکی",
    type: "ډول",
    phone: "ټیلیفون",
    createdAt: "نېټه",
    progress: "پرمختګ ٪",
    available: "شته",
    reserved: "ذخیره‌شده",
    sold: "پلورل شوی",
    totalUnits: "ټول واحدونه",
    name: "نوم",
  },
} as const;

function start(value?: string) {
  return value ? startOfKabulDate(value) : null;
}
function end(value?: string) {
  return value ? endOfKabulDate(value) : null;
}
function periodKey(date: Date, period: "daily" | "monthly") {
  return kabulDateKey(date, period);
}
function localized(value: unknown, locale: string): string {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, string>;
  return record[locale] || record.en || record.fa || "";
}
function sum(values: Array<number | null>): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

export async function buildReport(query: ReportQuery): Promise<ReportResult> {
  if (query.from && query.to && query.from > query.to) {
    throw new Error("INVALID_DATE_RANGE");
  }
  const labels = LABELS[query.locale];
  const [db, publicSettings] = await Promise.all([getDb(), getPublicSettings()]);
  const currency = publicSettings.currency;

  if (query.type === "sales") {
    const conditions: SQL[] = [eq(units.status, "sold")];
    if (query.projectId) conditions.push(eq(units.projectId, query.projectId));
    if (query.status && ["available", "reserved", "sold", "unavailable"].includes(query.status)) {
      conditions.length = 0;
      conditions.push(eq(units.status, query.status));
      if (query.projectId) conditions.push(eq(units.projectId, query.projectId));
    }
    if (start(query.from)) conditions.push(gte(units.soldAt, start(query.from)!));
    if (end(query.to)) conditions.push(lte(units.soldAt, end(query.to)!));

    const result = await db
      .select({
        id: units.id,
        code: units.code,
        floor: units.floor,
        areaSqm: units.areaSqm,
        salePrice: units.salePrice,
        amountMinor: sales.amountMinor,
        saleCurrency: sales.currency,
        status: units.status,
        soldAt: units.soldAt,
        projectCode: projects.code,
        projectName: projects.name,
      })
      .from(units)
      .innerJoin(projects, eq(units.projectId, projects.id))
      .leftJoin(activeSales, eq(activeSales.unitId, units.id))
      .leftJoin(sales, eq(sales.id, activeSales.saleId))
      .where(and(...conditions))
      .orderBy(asc(units.soldAt))
      .limit(5000);

    const currencies = new Set(result.filter(row => row.status === "sold").map(row => row.saleCurrency ?? currency.currency));
    if (currencies.size > 1) throw new Error("MIXED_SALES_CURRENCIES");
    const reportCurrency = { ...currency, currency: (currencies.values().next().value ?? currency.currency) as CurrencySettings["currency"] };
    const saleMinor = (row: typeof result[number]) => row.amountMinor ?? (row.salePrice === null ? null : row.salePrice * 100);
    const rows = result.map((row) => ({
      code: row.code,
      project: `${row.projectCode} · ${localized(row.projectName, query.locale)}`,
      floor: row.floor,
      area: row.areaSqm,
      status: row.status,
      salePrice: saleMinor(row) === null ? null : saleMinor(row)! / 100,
      soldAt: row.soldAt ? kabulDateOnly(row.soldAt) : null,
    }));
    const groupsMap = new Map<string, { count: number; amount: number }>();
    for (const row of result) {
      if (!row.soldAt) continue;
      const key = periodKey(row.soldAt, query.period);
      const current = groupsMap.get(key) ?? { count: 0, amount: 0 };
      current.count += 1;
      current.amount += saleMinor(row) ?? 0;
      if (!Number.isSafeInteger(current.amount)) throw new Error("SALES_TOTAL_TOO_LARGE");
      groupsMap.set(key, current);
    }
    return {
      type: query.type,
      period: query.period,
      currency: reportCurrency,
      title: labels.sales,
      columns: [
        { key: "code", label: labels.unit, width: 14 },
        { key: "project", label: labels.project, width: 32 },
        { key: "floor", label: labels.floor, width: 9 },
        { key: "area", label: labels.area, width: 12 },
        { key: "status", label: labels.status, width: 13 },
        { key: "salePrice", label: labels.salePrice, width: 18 },
        { key: "soldAt", label: labels.soldAt, width: 14 },
      ],
      rows,
      groups: [...groupsMap.entries()].map(([period, value]) => ({ period, count: value.count, amount: value.amount / 100 })),
      summary: {
        count: result.length,
        amount: (() => { const total = sum(result.map(saleMinor)); if (!Number.isSafeInteger(total)) throw new Error("SALES_TOTAL_TOO_LARGE"); return total / 100; })(),
      },
    };
  }

  if (query.type === "inquiries") {
    const result = await listInquiries({
      status: query.status,
      projectId: query.projectId,
      from: query.from,
      to: query.to,
      limit: 5000,
      offset: 0,
    });
    const rows = result.inquiries.map((row) => ({
      createdAt: kabulDateOnly(row.createdAt),
      customer: row.fullName,
      type: row.type,
      status: row.status,
      phone: row.phone,
      project: row.projectId ? String(row.projectId) : null,
    }));
    const groupsMap = new Map<string, { count: number; amount: number }>();
    for (const row of result.inquiries) {
      const key = periodKey(row.createdAt, query.period);
      const current = groupsMap.get(key) ?? { count: 0, amount: 0 };
      current.count += 1;
      groupsMap.set(key, current);
    }
    return {
      type: query.type,
      period: query.period,
      currency,
      title: labels.inquiries,
      columns: [
        { key: "createdAt", label: labels.createdAt, width: 14 },
        { key: "customer", label: labels.customer, width: 28 },
        { key: "type", label: labels.type, width: 20 },
        { key: "status", label: labels.status, width: 14 },
        { key: "phone", label: labels.phone, width: 18 },
      ],
      rows,
      groups: [...groupsMap.entries()].map(([period, value]) => ({ period, ...value })),
      summary: { count: result.total },
    };
  }

  if (query.type === "projects") {
    const conditions: SQL[] = [];
    if (query.projectId) conditions.push(eq(projects.id, query.projectId));
    if (query.status && ["active", "presale", "completed", "soon"].includes(query.status)) {
      conditions.push(eq(projects.status, query.status));
    }
    if (start(query.from)) conditions.push(gte(projects.createdAt, start(query.from)!));
    if (end(query.to)) conditions.push(lte(projects.createdAt, end(query.to)!));
    const result = await db
      .select()
      .from(projects)
      .where(and(...conditions))
      .orderBy(asc(projects.sortOrder), asc(projects.id))
      .limit(1000);
    const unitCounts = await db
      .select({
        projectId: units.projectId,
        status: units.status,
        count: sql<number>`count(*)::int`,
      })
      .from(units)
      .where(isNull(units.archivedAt))
      .groupBy(units.projectId, units.status);

    const rows = result.map((project) => {
      const counts = unitCounts.filter((row) => row.projectId === project.id);
      const count = (status: string) =>
        Number(counts.find((row) => row.status === status)?.count ?? 0);
      return {
        code: project.code,
        name: localized(project.name, query.locale),
        status: project.status,
        progress: project.completion,
        available: count("available"),
        reserved: count("reserved"),
        sold: count("sold"),
        totalUnits: counts.reduce((total, row) => total + Number(row.count), 0),
      };
    });
    return {
      type: query.type,
      period: query.period,
      currency,
      title: labels.projects,
      columns: [
        { key: "code", label: labels.code, width: 14 },
        { key: "name", label: labels.name, width: 32 },
        { key: "status", label: labels.status, width: 14 },
        { key: "progress", label: labels.progress, width: 13 },
        { key: "available", label: labels.available, width: 11 },
        { key: "reserved", label: labels.reserved, width: 11 },
        { key: "sold", label: labels.sold, width: 11 },
        { key: "totalUnits", label: labels.totalUnits, width: 12 },
      ],
      rows,
      groups: [],
      summary: {
        count: result.length,
        averageProgress: result.length
          ? Math.round(result.reduce((total, row) => total + row.completion, 0) / result.length)
          : 0,
      },
    };
  }

  // Unit status report
  const conditions: SQL[] = [isNull(units.archivedAt)];
  if (query.projectId) conditions.push(eq(units.projectId, query.projectId));
  if (query.status && ["available", "reserved", "sold", "unavailable"].includes(query.status)) {
    conditions.push(eq(units.status, query.status));
  }
  if (start(query.from)) conditions.push(gte(units.createdAt, start(query.from)!));
  if (end(query.to)) conditions.push(lte(units.createdAt, end(query.to)!));
  const result = await db
    .select({
      code: units.code,
      floor: units.floor,
      areaSqm: units.areaSqm,
      status: units.status,
      soldAt: units.soldAt,
      projectCode: projects.code,
      projectName: projects.name,
    })
    .from(units)
    .innerJoin(projects, eq(units.projectId, projects.id))
    .where(and(...conditions))
    .orderBy(asc(projects.sortOrder), asc(units.floor), asc(units.code))
    .limit(5000);
  const rows = result.map((row) => ({
    code: row.code,
    project: `${row.projectCode} · ${localized(row.projectName, query.locale)}`,
    floor: row.floor,
    area: row.areaSqm,
    status: row.status,
    soldAt: row.soldAt ? kabulDateOnly(row.soldAt) : null,
  }));
  return {
    type: query.type,
    period: query.period,
    currency,
    title: labels.units,
    columns: [
      { key: "code", label: labels.unit, width: 14 },
      { key: "project", label: labels.project, width: 32 },
      { key: "floor", label: labels.floor, width: 9 },
      { key: "area", label: labels.area, width: 12 },
      { key: "status", label: labels.status, width: 14 },
      { key: "soldAt", label: labels.soldAt, width: 14 },
    ],
    rows,
    groups: [],
    summary: {
      count: result.length,
      available: result.filter((row) => row.status === "available").length,
      reserved: result.filter((row) => row.status === "reserved").length,
      sold: result.filter((row) => row.status === "sold").length,
    },
  };
}