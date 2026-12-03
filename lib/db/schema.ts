import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const landRegistrations = pgTable("land_registrations", {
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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const portalRequests = pgTable("portal_requests", {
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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type LandRegistration = typeof landRegistrations.$inferSelect;
export type PortalRequest = typeof portalRequests.$inferSelect;