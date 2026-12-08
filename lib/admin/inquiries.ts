import { and, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { adminUsers, inquiryNotes, landRegistrations, portalRequests } from "@/lib/db/schema";
import { endOfKabulDate, startOfKabulDate } from "./dates";

export const INQUIRY_TYPES = [
  "apartment_purchase",
  "land_purchase",
  "partnership",
  "contact",
  "visit",
  "cooperation",
  "warranty",
  "other",
] as const;

export type InquiryType = (typeof INQUIRY_TYPES)[number];
export type InquirySource = "land" | "portal";

export interface UnifiedInquiry {
  source: InquirySource;
  id: number;
  type: InquiryType;
  fullName: string;
  email: string | null;
  phone: string | null;
  subject: string | null;
  message: string | null;
  locale: string;
  status: string;
  projectId: number | null;
  assignedTo: number | null;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, string | number | null>;
}

export interface InquiryFilters {
  type?: string;
  status?: string;
  projectId?: number;
  assignedTo?: number;
  from?: string;
  to?: string;
  q?: string;
  limit: number;
  offset: number;
}

export function landInquiryType(programType: string): InquiryType {
  return programType === "build" ? "partnership" : "land_purchase";
}

export function portalInquiryType(requestType: string): InquiryType {
  if (["apartment", "apartment_purchase"].includes(requestType)) return "apartment_purchase";
  if (["land", "land_purchase"].includes(requestType)) return "land_purchase";
  if (["partnership", "build"].includes(requestType)) return "partnership";
  if (["cooperation", "realtor"].includes(requestType)) return "cooperation";
  if (requestType === "visit") return "visit";
  if (requestType === "contact") return "contact";
  if (requestType === "warranty") return "warranty";
  return "other";
}

export async function listInquiries(filters: InquiryFilters) {
  const db = await getDb();
  const landConditions: SQL[] = [];
  const portalConditions: SQL[] = [];

  if (filters.status) {
    landConditions.push(eq(landRegistrations.status, filters.status));
    portalConditions.push(eq(portalRequests.status, filters.status));
  }
  if (filters.projectId) {
    landConditions.push(eq(landRegistrations.projectId, filters.projectId));
    portalConditions.push(eq(portalRequests.projectId, filters.projectId));
  }
  if (filters.assignedTo) {
    landConditions.push(eq(landRegistrations.assignedTo, filters.assignedTo));
    portalConditions.push(eq(portalRequests.assignedTo, filters.assignedTo));
  }
  if (filters.from) {
    landConditions.push(gte(landRegistrations.createdAt, startOfKabulDate(filters.from)));
    portalConditions.push(gte(portalRequests.createdAt, startOfKabulDate(filters.from)));
  }
  if (filters.to) {
    landConditions.push(lte(landRegistrations.createdAt, endOfKabulDate(filters.to)));
    portalConditions.push(lte(portalRequests.createdAt, endOfKabulDate(filters.to)));
  }
  if (filters.q) {
    const q = `%${filters.q}%`;
    const landSearch = or(
      ilike(landRegistrations.fullName, q),
      ilike(landRegistrations.phone, q),
      ilike(landRegistrations.message, q),
    );
    const portalSearch = or(
      ilike(portalRequests.fullName, q),
      ilike(portalRequests.phone, q),
      ilike(portalRequests.email, q),
      ilike(portalRequests.subject, q),
      ilike(portalRequests.message, q),
    );
    if (landSearch) landConditions.push(landSearch);
    if (portalSearch) portalConditions.push(portalSearch);
  }

  const type = filters.type;
  let includeLand = true;
  const includePortal = true;
  if (type === "land_purchase") {
    landConditions.push(eq(landRegistrations.programType, "buy"));
    portalConditions.push(sql`${portalRequests.requestType} in ('land','land_purchase')`);
  } else if (type === "partnership") {
    landConditions.push(eq(landRegistrations.programType, "build"));
    portalConditions.push(sql`${portalRequests.requestType} in ('partnership','build')`);
  } else if (type === "apartment_purchase") {
    includeLand = false;
    portalConditions.push(sql`${portalRequests.requestType} in ('apartment','apartment_purchase')`);
  } else if (type === "cooperation") {
    includeLand = false;
    portalConditions.push(sql`${portalRequests.requestType} in ('cooperation','realtor')`);
  } else if (type === "contact") {
    includeLand = false;
    portalConditions.push(eq(portalRequests.requestType, "contact"));
  } else if (type === "visit") {
    includeLand = false;
    portalConditions.push(eq(portalRequests.requestType, "visit"));
  } else if (type === "warranty") {
    includeLand = false;
    portalConditions.push(eq(portalRequests.requestType, "warranty"));
  }

  const landWhere = landConditions.length ? and(...landConditions) : undefined;
  const portalWhere = portalConditions.length ? and(...portalConditions) : undefined;

  const [landRows, portalRows, landCount, portalCount] = await Promise.all([
    includeLand
      ? db.select().from(landRegistrations).where(landWhere).orderBy(desc(landRegistrations.createdAt)).limit(2000)
      : Promise.resolve([]),
    includePortal
      ? db.select().from(portalRequests).where(portalWhere).orderBy(desc(portalRequests.createdAt)).limit(2000)
      : Promise.resolve([]),
    includeLand
      ? db.select({ count: sql<number>`count(*)::int` }).from(landRegistrations).where(landWhere)
      : Promise.resolve([{ count: 0 }]),
    includePortal
      ? db.select({ count: sql<number>`count(*)::int` }).from(portalRequests).where(portalWhere)
      : Promise.resolve([{ count: 0 }]),
  ]);

  const unified: UnifiedInquiry[] = [
    ...landRows.map((row) => ({
      source: "land" as const,
      id: row.id,
      type: landInquiryType(row.programType),
      fullName: row.fullName,
      email: null,
      phone: row.phone,
      subject: null,
      message: row.message,
      locale: row.locale,
      status: row.status,
      projectId: row.projectId,
      assignedTo: row.assignedTo,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      metadata: {
        areaSqm: row.areaSqm,
        allowedFloors: row.allowedFloors,
        frontageTier: row.frontageTier,
        deedStatus: row.deedStatus,
        programType: row.programType,
      },
    })),
    ...portalRows.map((row) => ({
      source: "portal" as const,
      id: row.id,
      type: portalInquiryType(row.requestType),
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      subject: row.subject,
      message: row.message,
      locale: row.locale,
      status: row.status,
      projectId: row.projectId,
      assignedTo: row.assignedTo,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      metadata: {
        agency: row.agency,
        warrantyTerm: row.warrantyTerm,
        unitId: row.unitId,
        requestType: row.requestType,
      },
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return {
    inquiries: unified.slice(filters.offset, filters.offset + filters.limit),
    total: Number(landCount[0]?.count ?? 0) + Number(portalCount[0]?.count ?? 0),
  };
}

export async function getInquiry(source: InquirySource, id: number) {
  const db = await getDb();
  if (source === "land") {
    const [row] = await db.select().from(landRegistrations).where(eq(landRegistrations.id, id)).limit(1);
    if (!row) return null;
    return {
      source,
      id: row.id,
      type: landInquiryType(row.programType),
      fullName: row.fullName,
      email: null,
      phone: row.phone,
      subject: null,
      message: row.message,
      locale: row.locale,
      status: row.status,
      projectId: row.projectId,
      assignedTo: row.assignedTo,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      metadata: {
        areaSqm: row.areaSqm,
        allowedFloors: row.allowedFloors,
        frontageTier: row.frontageTier,
        deedStatus: row.deedStatus,
        programType: row.programType,
      },
    } satisfies UnifiedInquiry;
  }
  const [row] = await db.select().from(portalRequests).where(eq(portalRequests.id, id)).limit(1);
  if (!row) return null;
  return {
    source,
    id: row.id,
    type: portalInquiryType(row.requestType),
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    subject: row.subject,
    message: row.message,
    locale: row.locale,
    status: row.status,
    projectId: row.projectId,
    assignedTo: row.assignedTo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    metadata: {
      agency: row.agency,
      warrantyTerm: row.warrantyTerm,
      unitId: row.unitId,
      requestType: row.requestType,
    },
  } satisfies UnifiedInquiry;
}

export async function getInquiryNotes(source: InquirySource, id: number) {
  const db = await getDb();
  return db
    .select({
      id: inquiryNotes.id,
      note: inquiryNotes.note,
      actorUserId: inquiryNotes.actorUserId,
      actorName: adminUsers.name,
      actorEmail: adminUsers.email,
      createdAt: inquiryNotes.createdAt,
    })
    .from(inquiryNotes)
    .leftJoin(adminUsers, eq(inquiryNotes.actorUserId, adminUsers.id))
    .where(and(eq(inquiryNotes.sourceType, source), eq(inquiryNotes.sourceId, id)))
    .orderBy(desc(inquiryNotes.createdAt));
}

export async function inquirySummary() {
  const db = await getDb();
  const [land, portal] = await Promise.all([
    db
      .select({
        status: landRegistrations.status,
        count: sql<number>`count(*)::int`,
      })
      .from(landRegistrations)
      .groupBy(landRegistrations.status),
    db
      .select({
        status: portalRequests.status,
        count: sql<number>`count(*)::int`,
      })
      .from(portalRequests)
      .groupBy(portalRequests.status),
  ]);
  const summary: Record<string, number> = {};
  for (const row of [...land, ...portal]) {
    summary[row.status] = (summary[row.status] ?? 0) + Number(row.count);
  }
  return summary;
}