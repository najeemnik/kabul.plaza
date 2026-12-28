import { HERO_COPY_KEYS, HERO_COPY_MAX } from "@/lib/hero-copy";
import { youtubeId } from "@/lib/youtube";
import { z } from "zod";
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

export const UnitStatusSchema = z.enum(["available", "reserved", "sold"]);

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
    description: localizedSchema(5000),
    tagline: localizedSchema(400),
    deed: localizedSchema(160),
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
    latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
    longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
    locationVerified: z.boolean().default(false),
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
  areaSqm: z.coerce.number().int().min(10).max(100000),
  pricePerSqm: z.coerce.number().int().min(0).max(1_000_000_000).nullable().optional(),
  bedrooms: z.coerce.number().int().min(0).max(30).nullable().optional(),
  status: UnitStatusSchema.default("available"),
  salePrice: z.coerce.number().int().min(0).max(1_000_000_000_000).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  soldAt: z.string().datetime({ offset: true }).nullable().optional(),
});

export const UnitPatchSchema = UnitInputSchema.partial().extend({ status: UnitStatusSchema.optional() });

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
});

export const MediaPatchSchema = z.object({
  projectId: z.coerce.number().int().positive().nullable().optional(),
  alt: localizedSchema(240).optional(),
  sortOrder: z.coerce.number().int().min(0).max(100000).optional(),
  isCover: z.boolean().optional(),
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
      if (value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return false;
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
    (value) => !value || (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && !/[\u0000-\u001f\u007f]/.test(value)),
    "Use an uploaded media path or a local /images/ path",
  );

const heroCopySchema = z.object(Object.fromEntries(
  HERO_COPY_KEYS.map((key) => [key, z.string().trim().max(HERO_COPY_MAX[key]).default("")]),
)).prefault({});

const heroSchema = z.object({
  heroCopy: heroCopySchema,
  slides: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        subtitle: z.string().trim().max(600).default(""),
        image: localImage.default(""),
        imageAlt: z.string().trim().max(240).default(""),
        ctaLabel: z.string().trim().max(100).default(""),
        ctaHref: publicUrlOrPath(500, true).default(""),
      }),
    )
    .max(12)
    .default([]),
});

const gallerySchema = z.object({
  youtubeUrl: z.string().trim().max(500).refine((url) => !url || !!youtubeId(url), "Use a valid HTTPS YouTube video URL").default(""),
  items: z
    .array(
      z.object({
        image: localImage.default(""),
        imageAlt: z.string().trim().max(240).default(""),
        caption: z.string().trim().max(500).default(""),
        category: z
          .enum(["exteriors", "interiors", "masterplan"])
          .default("exteriors"),
      }),
    )
    .max(30)
    .default([]),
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
  "backgrounds",
  "gallery",
  "company",
  "services",
  "contact",
  "social",
  "faq",
] as const;

export type ContentKey = (typeof CONTENT_KEYS)[number];

export const ContentSchemas: Record<ContentKey, z.ZodTypeAny> = {
  hero: heroSchema,
  backgrounds: z.object({ about: localImage.default(""), communities: localImage.default(""), resources: localImage.default(""), land: localImage.default(""), gallery: localImage.default("") }),
  gallery: gallerySchema,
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
  .regex(/[0-9]/, "Password must include a number")
    .refine((value) => new TextEncoder().encode(value).length <= 72, "Password must be at most 72 UTF-8 bytes");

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

export const SlideshowSettingsSchema = z.object({
  heroSeconds: z.coerce.number().min(2).max(30),
  gallerySeconds: z.coerce.number().min(2).max(30),
  projectSeconds: z.coerce.number().min(2).max(30),
});

const CurrencySettingsSchema = z.object({
  currency: z.enum(["USD", "AFN", "EUR"]),
  currencyDisplay: z.enum(["symbol", "code", "name"]),
  usdToAfnRate: z.coerce.number().positive().max(1_000_000).nullable().optional(),
});

export const SettingsInputSchema = z.discriminatedUnion("key", [
  z.object({ key: z.literal("company"), value: CompanySettingsSchema }),
  z.object({ key: z.literal("localization"), value: LocalizationSettingsSchema }),
  z.object({ key: z.literal("currency"), value: CurrencySettingsSchema }),
  z.object({ key: z.literal("slideshow"), value: SlideshowSettingsSchema }),
]);