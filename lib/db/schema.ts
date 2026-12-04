import {
  bigint,
  boolean,
  doublePrecision,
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
    description: jsonb("description").$type<LocalizedText>().notNull(),
    tagline: jsonb("tagline").$type<LocalizedText>().notNull().default({ fa: "", en: "", ps: "" }),
    deed: jsonb("deed").$type<LocalizedText>().notNull().default({ fa: "", en: "", ps: "" }),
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

export const units = pgTable(
  "units",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    floor: integer("floor").notNull().default(1),
    areaSqm: integer("area_sqm").notNull().default(120),
    pricePerSqm: integer("price_per_sqm"),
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
  ],
);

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
    index("idx_portal_type").on(table.requestType),
  ],
);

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