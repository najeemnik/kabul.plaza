import type { Lang } from "@/lib/db/schema";
export type Localized = Record<Lang, string>;
export type ComparisonUnit = {
  id: number; code: string; floor: number; areaSqm: number; bedrooms: number | null; bathrooms: number | null; unitType: string | null;
  status: "available" | "reserved" | "sold" | "unavailable"; pricePerSqmMinor: number | null;
  project: { code: string; slug: string; name: Localized; address: Localized; features: Record<Lang, string[]> };
  media: { kind: "image" | "plan"; url: string; alt: Localized; credit: string }[];
};
