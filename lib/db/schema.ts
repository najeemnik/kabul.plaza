import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type Lang = "fa" | "en" | "ps";
export type LocalizedText = Record<Lang, string>;

export const adminUsers = pgTable(
  "admin_users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull().default(""),
    passwordHash: text("password_hash").notNull(),
    // super_admin | admin | sales_manager | content_manager | viewer
    role: text("role").notNull().default("viewer"),
    active: boolean("active").notNull().default(true),
    failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    passwordChangedAt: timestamp("password_changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("admin_users_email_unique").on(table.email)],
);

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: serial("id").primaryKey(),
    tokenHash: text("token_hash").notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    csrfTokenHash: text("csrf_token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    ipHash: text("ip_hash"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("admin_sessions_token_unique").on(table.tokenHash),
    index("idx_admin_sessions_user").on(table.userId),
    index("idx_admin_sessions_expiry").on(table.expiresAt),
  ],
);

export const projects = pgTable(
  "projects",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    slug: text("slug").notNull(),
    name: jsonb("name").$type<LocalizedText>().notNull(),
    address: jsonb("address").$type<LocalizedText>().notNull(),
    district: jsonb("district").$type<LocalizedText>().notNull().default({ fa: "", en: "", ps: "" }),
    description: jsonb("description").$type<LocalizedText>().notNull(),
    tagline: jsonb("tagline").$type<LocalizedText>().notNull().default({ fa: "", en: "", ps: "" }),
    deed: jsonb("deed").$type<LocalizedText>().notNull().default({ fa: "", en: "", ps: "" }),
    features: jsonb("features").$type<Record<Lang, string[]>>().notNull().default({ fa: [], en: [], ps: [] }),
    // active | presale | completed | soon
    status: text("status").notNull().default("active"),
    pricePerSqm: integer("price_per_sqm").notNull().default(0),
    completion: integer("completion").notNull().default(0),
    floors: integer("floors").notNull().default(1),
    basementFloors: integer("basement_floors").notNull().default(0),
    startDate: text("start_date"),
    endDate: text("end_date"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    locationVerified: boolean("location_verified").notNull().default(false),
    mapX: integer("map_x").notNull().default(50),
    mapY: integer("map_y").notNull().default(50),
    sunFacing: boolean("sun_facing").notNull().default(true),
    soldOutFloors: jsonb("sold_out_floors").$type<number[]>().notNull().default([]),
    videoUrls: jsonb("video_urls").$type<string[]>().notNull().default([]),
    published: boolean("published").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("projects_code_unique").on(table.code),
    uniqueIndex("projects_slug_unique").on(table.slug),
    index("idx_projects_status").on(table.status),
    index("idx_projects_published").on(table.published),
    index("idx_projects_archived").on(table.archivedAt),
  ],
);

// Buildings and floors are deliberately not synthesized from project summaries.
export const buildings = pgTable("buildings", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("buildings_project_name_unique").on(table.projectId, table.name)]);

export const floors = pgTable("floors", {
  id: serial("id").primaryKey(),
  buildingId: integer("building_id").notNull().references(() => buildings.id, { onDelete: "restrict" }),
  number: integer("number").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("floors_building_number_unique").on(table.buildingId, table.number)]);

export const units = pgTable(
  "units",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    buildingId: integer("building_id").references(() => buildings.id, { onDelete: "restrict" }),
    floorId: integer("floor_id").references(() => floors.id, { onDelete: "restrict" }),
    bathrooms: integer("bathrooms"),
    unitType: text("unit_type"),
    description: jsonb("description").$type<LocalizedText>(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    floor: integer("floor").notNull().default(1),
    areaSqm: integer("area_sqm").notNull().default(120),
    pricePerSqm: integer("price_per_sqm"),
    pricePerSqmMinor: bigint("price_per_sqm_minor", { mode: "number" }),
    bedrooms: integer("bedrooms"),
    // available | reserved | sold
    status: text("status").notNull().default("available"),
    // Actual recorded contract value; never estimated by the reports module.
    salePrice: bigint("sale_price", { mode: "number" }),
    notes: text("notes"),
    soldAt: timestamp("sold_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("units_project_code_unique").on(table.projectId, table.code),
    index("idx_units_project").on(table.projectId),
    index("idx_units_status").on(table.status),
    index("idx_units_sold_at").on(table.soldAt),
  ],
);

export const projectPricingPolicies = pgTable("project_pricing_policies", {
  projectId: integer("project_id").primaryKey().references(() => projects.id, { onDelete: "restrict" }),
  referenceFloor: integer("reference_floor").notNull(),
  incrementBps: integer("increment_bps").notNull().default(150),
  incrementsPerFloor: integer("increments_per_floor").notNull().default(1),
  updatedBy: integer("updated_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [check("pricing_policy_rate_check", sql`${table.incrementBps} between 0 and 10000`), check("pricing_policy_steps_check", sql`${table.incrementsPerFloor} between 1 and 10`)]);

export const pricingPolicyEvents = pgTable("pricing_policy_events", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "restrict" }),
  actorId: integer("actor_id").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  previous: jsonb("previous").$type<Record<string, unknown>>(),
  next: jsonb("next").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// PII and contractual details are exposed only through explicitly guarded APIs.
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reservations = pgTable("reservations", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id").notNull().references(() => units.id, { onDelete: "restrict" }),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "restrict" }),
  assignedTo: integer("assigned_to").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  status: text("status").notNull().default("pending"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex("reservations_one_active_per_unit").on(table.unitId).where(sql`${table.status} in ('pending', 'confirmed')`),
  index("reservations_expiry_idx").on(table.status, table.expiresAt),
  check("reservations_status_check", sql`${table.status} in ('pending', 'confirmed', 'cancelled', 'expired', 'converted')`),
]);

export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id").notNull().references(() => units.id, { onDelete: "restrict" }),
  reservationId: integer("reservation_id").notNull().references(() => reservations.id, { onDelete: "restrict" }),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "restrict" }),
  employeeId: integer("employee_id").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  contractReference: text("contract_reference").notNull(),
  soldAt: timestamp("sold_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("sales_id_unit_unique").on(table.id, table.unitId), uniqueIndex("sales_reservation_unique").on(table.reservationId), uniqueIndex("sales_contract_unique").on(table.contractReference),
  check("sales_amount_check", sql`${table.amountMinor} > 0 and ${table.amountMinor} <= 100000000000000`),
  check("sales_currency_check", sql`${table.currency} in ('USD', 'AFN', 'EUR')`),
]);

export const installmentPlans = pgTable("installment_plans", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").notNull().references(() => sales.id, { onDelete: "restrict" }),
  downPaymentMinor: bigint("down_payment_minor", { mode: "number" }).notNull(),
  months: integer("months").notNull(),
  monthlyMinor: bigint("monthly_minor", { mode: "number" }).notNull(),
  finalMinor: bigint("final_minor", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("installment_plans_sale_unique").on(table.saleId),
  check("installment_months_check", sql`${table.months} between 6 and 36`),
  check("installment_amounts_check", sql`${table.downPaymentMinor} > 0 and ${table.monthlyMinor} >= 0 and ${table.finalMinor} >= 0`),
]);

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").notNull().references(() => sales.id, { onDelete: "restrict" }),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }).notNull(),
  method: text("method").notNull(),
  reference: text("reference").notNull(),
  createdBy: integer("created_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("payments_sale_reference_unique").on(table.saleId, table.reference),
  check("payments_amount_check", sql`${table.amountMinor} > 0 and ${table.amountMinor} <= 100000000000000`),
  check("payments_method_check", sql`${table.method} in ('cash', 'bank', 'other')`),
]);

// Only a currently valid sale occupies a unit. Historical sales are immutable.
export const activeSales = pgTable("active_sales", {
  unitId: integer("unit_id").primaryKey().references(() => units.id, { onDelete: "restrict" }),
  saleId: integer("sale_id").notNull().references(() => sales.id, { onDelete: "restrict" }),
}, table => [uniqueIndex("active_sales_sale_unique").on(table.saleId), foreignKey({ name: "active_sales_match_unit_fk", columns: [table.saleId, table.unitId], foreignColumns: [sales.id, sales.unitId] }).onDelete("restrict")]);

// First due date is explicitly agreed; older plans remain unscheduled until entered.
export const installmentSchedules = pgTable("installment_schedules", {
  saleId: integer("sale_id").primaryKey().references(() => sales.id, { onDelete: "restrict" }),
  firstDueDate: date("first_due_date").notNull(),
  createdBy: integer("created_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Due-date corrections are append-only; the latest approved correction wins.
export const scheduleCorrections = pgTable("schedule_corrections", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").notNull().references(() => sales.id, { onDelete: "restrict" }),
  firstDueDate: date("first_due_date").notNull(),
  reason: text("reason").notNull(),
  createdBy: integer("created_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("schedule_corrections_sale_idx").on(table.saleId, table.id)]);

// A reversal corrects a ledger entry; it does not execute a bank refund.
export const paymentReversals = pgTable("payment_reversals", {
  id: serial("id").primaryKey(),
  paymentId: integer("payment_id").notNull().references(() => payments.id, { onDelete: "restrict" }),
  reason: text("reason").notNull(),
  createdBy: integer("created_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("payment_reversals_payment_unique").on(table.paymentId)]);
// Records a reconciled payout; no banking operation is initiated by this app.
export const refunds = pgTable("refunds", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").notNull().references(() => sales.id, { onDelete: "restrict" }),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }).notNull(),
  method: text("method").notNull(),
  reference: text("reference").notNull(),
  reason: text("reason").notNull(),
  createdBy: integer("created_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("refunds_sale_reference_unique").on(table.saleId, table.reference),
  check("refunds_amount_check", sql`${table.amountMinor} > 0 and ${table.amountMinor} <= 100000000000000`),
  check("refunds_method_check", sql`${table.method} in ('cash', 'bank', 'other')`)]);
export const refundReversals = pgTable("refund_reversals", {
  id: serial("id").primaryKey(),
  refundId: integer("refund_id").notNull().references(() => refunds.id, { onDelete: "restrict" }),
  reason: text("reason").notNull(),
  createdBy: integer("created_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("refund_reversals_refund_unique").on(table.refundId)]);
export const saleReversals = pgTable("sale_reversals", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").notNull().references(() => sales.id, { onDelete: "restrict" }),
  reason: text("reason").notNull(),
  createdBy: integer("created_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("sale_reversals_sale_unique").on(table.saleId)]);

// These events are inserted in the same transaction as the business change.
export const unitEvents = pgTable("unit_events", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id").notNull().references(() => units.id, { onDelete: "restrict" }),
  actorId: integer("actor_id").references(() => adminUsers.id, { onDelete: "restrict" }),
  kind: text("kind").notNull(),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("unit_events_unit_idx").on(table.unitId, table.id)]);

export const media = pgTable(
  "media",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    // image | video
    kind: text("kind").notNull().default("image"),
    // upload | link
    source: text("source").notNull().default("upload"),
    url: text("url").notNull(),
    storagePath: text("storage_path"),
    thumbnailUrl: text("thumbnail_url"),
    originalName: text("original_name"),
    mimeType: text("mime_type"),
    sizeBytes: integer("size_bytes"),
    width: integer("width"),
    height: integer("height"),
    alt: jsonb("alt").$type<LocalizedText>().notNull().default({ fa: "", en: "", ps: "" }),
    sortOrder: integer("sort_order").notNull().default(0),
    category: text("category").notNull().default("other"),
    credit: text("credit").notNull().default(""),
    posterMediaId: integer("poster_media_id"),
    approved: boolean("approved").notNull().default(false),
    isCover: boolean("is_cover").notNull().default(false),
    createdBy: integer("created_by").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_media_project").on(table.projectId),
    index("idx_media_kind").on(table.kind),
    index("idx_media_sort").on(table.sortOrder),
    index("idx_media_cover").on(table.projectId, table.isCover),
    foreignKey({ columns: [table.posterMediaId], foreignColumns: [table.id], name: "media_poster_fk" }).onDelete("set null"),
    check("media_category_check", sql`${table.category} in ('exterior', 'interior', 'apartments', 'lobby', 'facilities', 'construction', 'other')`),
  ],
);

export const unitMedia = pgTable("unit_media", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id").notNull().references(() => units.id, { onDelete: "restrict" }),
  mediaId: integer("media_id").notNull().references(() => media.id, { onDelete: "restrict" }),
  kind: text("kind").notNull(),
  createdBy: integer("created_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("unit_media_unique").on(table.unitId, table.mediaId), check("unit_media_kind_check", sql`${table.kind} in ('image', 'plan')`)]);

export const landRegistrations = pgTable(
  "land_registrations",
  {
    id: serial("id").primaryKey(),
    programType: text("program_type").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    areaSqm: integer("area_sqm").notNull(),
    allowedFloors: integer("allowed_floors"),
    frontageTier: text("frontage_tier"),
    deedStatus: text("deed_status"),
    message: text("message"),
    locale: text("locale").notNull().default("fa"),
    status: text("status").notNull().default("new"),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    assignedTo: integer("assigned_to").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_land_created_at").on(table.createdAt),
    index("idx_land_status").on(table.status),
    index("idx_land_assigned").on(table.assignedTo),
    index("idx_land_project").on(table.projectId),
  ],
);

export const portalRequests = pgTable(
  "portal_requests",
  {
    id: serial("id").primaryKey(),
    requestType: text("request_type").notNull(),
    fullName: text("full_name").notNull(),
    email: text("email"),
    phone: text("phone"),
    agency: text("agency"),
    subject: text("subject"),
    warrantyTerm: text("warranty_term"),
    message: text("message").notNull(),
    locale: text("locale").notNull().default("fa"),
    status: text("status").notNull().default("new"),
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    unitId: integer("unit_id").references(() => units.id, { onDelete: "set null" }),
    assignedTo: integer("assigned_to").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_portal_created_at").on(table.createdAt),
    index("idx_portal_status").on(table.status),
    index("idx_portal_assigned").on(table.assignedTo),
    index("idx_portal_project").on(table.projectId),
    index("idx_portal_unit").on(table.unitId),
    index("idx_portal_type").on(table.requestType),
  ],
);

// A single lock row serializes policy changes and confirmation checks across projects/staff.
export const visitSchedulerLock = pgTable("visit_scheduler_lock", {
  id: integer("id").primaryKey(),
  staffCapacity: integer("staff_capacity"),
}, table => [check("visit_scheduler_singleton_check", sql`${table.id} = 1`), check("visit_staff_capacity_check", sql`${table.staffCapacity} is null or ${table.staffCapacity} between 1 and 20`)]);

export const visitPolicies = pgTable("visit_policies", {
  projectId: integer("project_id").primaryKey().references(() => projects.id, { onDelete: "restrict" }),
  timezone: text("timezone").notNull(),
  weekdays: jsonb("weekdays").$type<number[]>().notNull(),
  startMinutes: integer("start_minutes").notNull(),
  endMinutes: integer("end_minutes").notNull(),
  slotMinutes: integer("slot_minutes").notNull(),
  capacity: integer("capacity").notNull(),
  active: boolean("active").notNull().default(false),
  updatedBy: integer("updated_by").notNull().references(() => adminUsers.id, { onDelete: "restrict" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  check("visit_policy_zone_check", sql`${table.timezone} = 'Asia/Kabul'`),
  check("visit_policy_time_check", sql`${table.startMinutes} >= 0 and ${table.endMinutes} <= 1440 and ${table.startMinutes} < ${table.endMinutes} and ${table.slotMinutes} between 15 and 120 and ${table.slotMinutes} % 15 = 0 and (${table.endMinutes} - ${table.startMinutes}) % ${table.slotMinutes} = 0`),
  check("visit_policy_capacity_check", sql`${table.capacity} between 1 and 20`),
]);

export const visitAppointments = pgTable("visit_appointments", {
  id: serial("id").primaryKey(),
  inquiryId: integer("inquiry_id").notNull().references(() => portalRequests.id, { onDelete: "restrict" }),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "restrict" }),
  unitId: integer("unit_id").references(() => units.id, { onDelete: "restrict" }),
  tokenHash: text("token_hash").notNull(),
  phoneNormalized: text("phone_normalized").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  visitors: integer("visitors").notNull(),
  status: text("status").notNull().default("pending"),
  assignedTo: integer("assigned_to").references(() => adminUsers.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex("visit_inquiry_unique").on(table.inquiryId),
  uniqueIndex("visit_token_unique").on(table.tokenHash),
  uniqueIndex("visit_active_duplicate_unique").on(table.projectId, table.startsAt, table.phoneNormalized).where(sql`${table.status} in ('pending','confirmed','reschedule_requested')`),
  index("visit_project_start_idx").on(table.projectId, table.startsAt),
  index("visit_staff_start_idx").on(table.assignedTo, table.startsAt),
  index("visit_status_idx").on(table.status),
  index("visit_unit_idx").on(table.unitId),
  check("visit_status_check", sql`${table.status} in ('pending','confirmed','reschedule_requested','completed','cancelled','rejected')`),
  check("visit_time_check", sql`${table.endsAt} > ${table.startsAt}`),
  check("visit_visitors_check", sql`${table.visitors} between 1 and 20`),
  check("visit_confirmed_staff_check", sql`${table.status} <> 'confirmed' or ${table.assignedTo} is not null`),
]);

export const visitHistory = pgTable("visit_history", {
  id: serial("id").primaryKey(),
  appointmentId: integer("appointment_id").notNull().references(() => visitAppointments.id, { onDelete: "restrict" }),
  actorId: integer("actor_id").references(() => adminUsers.id, { onDelete: "restrict" }),
  action: text("action").notNull(),
  note: text("note"),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("visit_history_appointment_idx").on(table.appointmentId, table.id)]);

export const siteContent = pgTable(
  "site_content",
  {
    key: text("key").notNull(),
    locale: text("locale").notNull(),
    value: jsonb("value").$type<unknown>().notNull(),
    published: boolean("published").notNull().default(true),
    updatedBy: integer("updated_by").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.key, table.locale] })],
);

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedBy: integer("updated_by").references(() => adminUsers.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inquiryNotes = pgTable(
  "inquiry_notes",
  {
    id: serial("id").primaryKey(),
    sourceType: text("source_type").notNull(),
    sourceId: integer("source_id").notNull(),
    note: text("note").notNull(),
    actorUserId: integer("actor_user_id").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_inquiry_notes_source").on(table.sourceType, table.sourceId),
    index("idx_inquiry_notes_created").on(table.createdAt),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorUserId: integer("actor_user_id").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    outcome: text("outcome").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    ipHash: text("ip_hash"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_audit_logs_created_at").on(table.createdAt),
    index("idx_audit_logs_actor").on(table.actorUserId),
    index("idx_audit_logs_action").on(table.action),
  ],
);

// Public content is stored per locale; administrative roles are enforced in lib/rbac.ts.
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("idx_rate_limits_expiry").on(table.expiresAt)],
);

export type LandRegistration = typeof landRegistrations.$inferSelect;
export type PortalRequest = typeof portalRequests.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
export type AdminSession = typeof adminSessions.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
export type UnitRow = typeof units.$inferSelect;
export type MediaRow = typeof media.$inferSelect;
export type SiteContentRow = typeof siteContent.$inferSelect;
export type SiteSettingRow = typeof siteSettings.$inferSelect;
export type InquiryNote = typeof inquiryNotes.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type RateLimit = typeof rateLimits.$inferSelect;