import { z } from "zod";
import { mediaCategories } from "@/lib/gallery-types";
import { isValidDateOnly } from "./dates";

const emptyLocalized = { fa: "", en: "", ps: "" };

export function localizedSchema(max: number, required = false) {
  const field = required
    ? z.string().trim().min(1).max(max)
    : z.string().trim().max(max);
  return z
    .object({ fa: field, en: field, ps: field })
    .default(emptyLocalized);
}

export const ProjectStatusSchema = z.enum([
  "active",
  "presale",
  "completed",
  "soon",
]);

export const UnitStatusSchema = z.enum(["available", "reserved", "sold", "unavailable"]);

export const InquiryStatusSchema = z.enum([
  "new",
  "contacted",
  "in_progress",
  "completed",
  "rejected",
]);

export const ProjectInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers and dashes"),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
    name: localizedSchema(160, true),
    address: localizedSchema(300, true),
    district: localizedSchema(120).optional(),
    description: localizedSchema(5000),
    tagline: localizedSchema(400),
    deed: localizedSchema(160),
    features: z.object({ fa: z.array(z.string().trim().min(1).max(160)).max(30), en: z.array(z.string().trim().min(1).max(160)).max(30), ps: z.array(z.string().trim().min(1).max(160)).max(30) }).optional(),
    status: ProjectStatusSchema.default("active"),
    pricePerSqm: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
    completion: z.coerce.number().int().min(0).max(100).default(0),
    floors: z.coerce.number().int().min(1).max(200).default(1),
    basementFloors: z.coerce.number().int().min(0).max(20).default(0),
    startDate: z
      .string()
      .refine(isValidDateOnly, "Invalid calendar date")
      .nullable()
      .optional(),
    endDate: z
      .string()
      .refine(isValidDateOnly, "Invalid calendar date")
      .nullable()
      .optional(),
    latitude: z.preprocess(v => typeof v === "string" && v.trim() !== "" ? Number(v) : v, z.number().finite().min(-90).max(90).nullable().optional()),
    longitude: z.preprocess(v => typeof v === "string" && v.trim() !== "" ? Number(v) : v, z.number().finite().min(-180).max(180).nullable().optional()),
    locationVerified: z.boolean().default(false),
    confirmLocationChange: z.boolean().optional(),
    mapX: z.coerce.number().int().min(0).max(100).default(50),
    mapY: z.coerce.number().int().min(0).max(100).default(50),
    sunFacing: z.boolean().default(true),
    soldOutFloors: z.array(z.coerce.number().int().min(0).max(200)).max(200).default([]),
    videoUrls: z
      .array(z.string().trim().url().max(1000).refine((url) => url.startsWith("https://"), "HTTPS required"))
      .max(20)
      .default([]),
    published: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
  })
  .superRefine((value, ctx) => {
    if (value.district && Object.values(value.district).some(Boolean) && !Object.values(value.district).every(Boolean)) {
      ctx.addIssue({ code: "custom", path: ["district"], message: "Enter the district in all three languages or leave all blank" });
    }
    const hasLat = value.latitude !== null && value.latitude !== undefined;
    const hasLng = value.longitude !== null && value.longitude !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: "custom",
        path: [hasLat ? "longitude" : "latitude"],
        message: "Both latitude and longitude are required",
      });
    }
    if (value.locationVerified && (!hasLat || !hasLng)) {
      ctx.addIssue({
        code: "custom",
        path: ["locationVerified"],
        message: "Verified coordinates are required before marking a location verified",
      });
    }
    if (value.startDate && value.endDate && value.endDate < value.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Expected completion cannot precede the start date",
      });
    }
  });

export type ProjectInput = z.infer<typeof ProjectInputSchema>;

export const UnitInputSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  code: z.string().trim().min(1).max(40),
  floor: z.coerce.number().int().min(-10).max(200),
  buildingId: z.number().int().positive().nullable().optional(),
  floorId: z.number().int().positive().nullable().optional(),
  bathrooms: z.number().int().min(0).max(30).nullable().optional(),
  unitType: z.string().trim().max(80).nullable().optional(),
  description: localizedSchema(2000).nullable().optional(),
  areaSqm: z.coerce.number().int().min(10).max(100000),
  pricePerSqm: z.coerce.number().int().min(0).max(1_000_000_000).nullable().optional(),
  pricePerSqmMinor: z.number().int().positive().max(100_000_000_000).nullable().optional(),
  bedrooms: z.coerce.number().int().min(0).max(30).nullable().optional(),
  status: UnitStatusSchema.default("available"),
  salePrice: z.coerce.number().int().min(0).max(1_000_000_000_000).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  soldAt: z.string().datetime({ offset: true }).nullable().optional(),
});

export const UnitPatchSchema = UnitInputSchema.partial();

export const MediaLinkSchema = z.object({
  projectId: z.coerce.number().int().positive().nullable().optional(),
  kind: z.literal("video"),
  url: z
    .string()
    .trim()
    .url()
    .max(1000)
    .refine((url) => url.startsWith("https://"), "Only HTTPS video links are allowed"),
  alt: localizedSchema(240),
  approved: z.boolean().default(false),
});

export const MediaPatchSchema = z.object({
  projectId: z.coerce.number().int().positive().nullable().optional(),
  alt: localizedSchema(240).removeDefault().optional(),
  sortOrder: z.coerce.number().int().min(0).max(100000).optional(),
  isCover: z.boolean().optional(),
  category: z.enum(mediaCategories).optional(),
  credit: z.string().trim().max(500).optional(),
  posterMediaId: z.number().int().positive().nullable().optional(),
  approved: z.boolean().optional(),
});

export const ReorderSchema = z.object({
  projectId: z.coerce.number().int().positive().nullable().optional(),
  items: z
    .array(
      z.object({
        id: z.coerce.number().int().positive(),
        sortOrder: z.coerce.number().int().min(0).max(100000),
      }),
    )
    .min(1)
    .max(500),
});

function optionalEmail(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .refine(
      (value) => !value || z.string().email().safeParse(value).success,
      "Invalid email",
    );
}

function publicUrlOrPath(max: number, allowAnchor = false) {
  return z
    .string()
    .trim()
    .max(max)
    .refine((value) => {
      if (!value) return true;
      if (value.startsWith("//")) return false;
      if (value.startsWith("/") || (allowAnchor && value.startsWith("#"))) return true;
      return /^https:\/\//i.test(value);
    }, "Only a local path or HTTPS URL is allowed");
}

const localImage = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => !value || (value.startsWith("/") && !value.startsWith("//")),
    "Use an uploaded media path or a local /images/ path",
  );

const heroSchema = z.object({
  slides: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        subtitle: z.string().trim().max(600).default(""),
        image: localImage.default(""),
        video: z.string().trim().max(1000).refine(value => !value || /^\/api\/media\/file\/videos\/[a-zA-Z0-9-]+\.(mp4|webm)$/.test(value), "Use an uploaded video file").default(""),
        ctaLabel: z.string().trim().max(100).default(""),
        ctaHref: publicUrlOrPath(500, true).default(""),
      }),
    )
    .max(12),
});

const companySchema = z.object({
  title: z.string().trim().max(240).default(""),
  body: z.string().trim().max(8000).default(""),
  highlights: z
    .array(z.object({ title: z.string().trim().max(180), value: z.string().trim().max(180) }))
    .max(12)
    .default([]),
});

const servicesSchema = z.object({
  items: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        description: z.string().trim().max(1500).default(""),
      }),
    )
    .max(30)
    .default([]),
});

const contactSchema = z.object({
  phone: z.string().trim().max(40).default(""),
  whatsapp: z.string().trim().max(40).default(""),
  email: optionalEmail(200).default(""),
  address: z.string().trim().max(500).default(""),
  hours: z.string().trim().max(300).default(""),
});

const socialSchema = z.object({
  items: z
    .array(
      z.object({
        platform: z.string().trim().min(1).max(60),
        url: z.string().trim().url().max(1000).refine((url) => url.startsWith("https://"), "HTTPS required"),
      }),
    )
    .max(20)
    .default([]),
});

const faqSchema = z.object({
  items: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(400),
        answer: z.string().trim().min(1).max(3000),
      }),
    )
    .max(60)
    .default([]),
});

export const CONTENT_KEYS = [
  "hero",
  "company",
  "services",
  "contact",
  "social",
  "faq",
] as const;

export type ContentKey = (typeof CONTENT_KEYS)[number];

export const ContentSchemas: Record<ContentKey, z.ZodTypeAny> = {
  hero: heroSchema,
  company: companySchema,
  services: servicesSchema,
  contact: contactSchema,
  social: socialSchema,
  faq: faqSchema,
};

export const ContentInputSchema = z.object({
  key: z.enum(CONTENT_KEYS),
  locale: z.enum(["fa", "en", "ps"]),
  value: z.unknown(),
  published: z.boolean().default(true),
});

export const InquiryPatchSchema = z.object({
  status: InquiryStatusSchema.optional(),
  assignedTo: z.coerce.number().int().positive().nullable().optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
});

export const InquiryNoteSchema = z.object({
  note: z.string().trim().min(1).max(3000),
});

export const RoleSchema = z.enum([
  "super_admin",
  "admin",
  "sales_manager",
  "content_manager",
  "viewer",
]);

export const PasswordSchema = z
  .string()
  .min(12)
  .max(128)
  .regex(/[A-Za-z]/, "Password must include a letter")
  .regex(/[0-9]/, "Password must include a number");

export const UserCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(200),
  password: PasswordSchema,
  role: RoleSchema,
  active: z.boolean().default(true),
});

export const UserPatchSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  role: RoleSchema.optional(),
  active: z.boolean().optional(),
  password: PasswordSchema.optional(),
});

export const ProfileSchema = z.object({
  name: z.string().trim().min(1).max(160),
});

export const CompanySettingsSchema = z.object({
  companyName: z.string().trim().min(1).max(200),
  phone: z.string().trim().max(40).default(""),
  whatsapp: z.string().trim().max(40).default(""),
  email: optionalEmail(200).default(""),
  address: z.string().trim().max(500).default(""),
});

export const LocalizationSettingsSchema = z.object({
  defaultLocale: z.enum(["fa", "en", "ps"]),
  enabledLocales: z.array(z.enum(["fa", "en", "ps"])).min(1).max(3),
});

export const CurrencySettingsSchema = z.object({
  currency: z.enum(["USD", "AFN", "EUR"]),
  currencyDisplay: z.enum(["symbol", "code", "name"]),
  usdToAfnRate: z.coerce.number().positive().max(1_000_000).nullable().optional(),
});

export const SettingsInputSchema = z.discriminatedUnion("key", [
  z.object({ key: z.literal("company"), value: CompanySettingsSchema }),
  z.object({ key: z.literal("localization"), value: LocalizationSettingsSchema }),
  z.object({ key: z.literal("currency"), value: CurrencySettingsSchema }),
  z.object({ key: z.literal("installments"), value: z.object({ minDownPercent: z.number().int().min(25).max(80), maxDownPercent: z.number().int().min(25).max(80), minMonths: z.number().int().min(6).max(36), maxMonths: z.number().int().min(6).max(36) }).refine(v => v.minDownPercent <= v.maxDownPercent && v.minMonths <= v.maxMonths) }),
]);