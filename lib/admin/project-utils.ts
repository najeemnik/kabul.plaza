import { sanitizeString } from "@/lib/security";
import type { ProjectInput } from "./validators";

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
}

export function cleanLocalized(value: { fa: string; en: string; ps: string }) {
  return {
    fa: sanitizeString(value.fa),
    en: sanitizeString(value.en),
    ps: sanitizeString(value.ps),
  };
}

export function projectValues(input: ProjectInput, fallbackSlug?: string, fallbackFeatures?: Record<"fa" | "en" | "ps", string[]>, fallbackDistrict?: { fa: string; en: string; ps: string }) {
  const slug =
    fallbackSlug ||
    input.slug ||
    slugify(`${input.code}-${input.name.en || input.name.fa}`) ||
    `project-${Date.now()}`;
  return {
    code: sanitizeString(input.code).toUpperCase(),
    slug,
    name: cleanLocalized(input.name),
    address: cleanLocalized(input.address),
    district: cleanLocalized(input.district ?? fallbackDistrict ?? { fa: "", en: "", ps: "" }),
    description: cleanLocalized(input.description),
    tagline: cleanLocalized(input.tagline),
    deed: cleanLocalized(input.deed),
    features: Object.fromEntries((["fa", "en", "ps"] as const).map(lang => [lang, (input.features?.[lang] ?? fallbackFeatures?.[lang] ?? []).map(sanitizeString).filter(Boolean)])) as Record<"fa" | "en" | "ps", string[]>,
    status: input.status,
    pricePerSqm: input.pricePerSqm,
    completion: input.completion,
    floors: input.floors,
    basementFloors: input.basementFloors,
    startDate: input.startDate || null,
    endDate: input.endDate || null,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    locationVerified: input.locationVerified,
    mapX: input.mapX,
    mapY: input.mapY,
    sunFacing: input.sunFacing,
    soldOutFloors: [...new Set(input.soldOutFloors)].sort((a, b) => a - b),
    videoUrls: input.videoUrls,
    published: input.published,
    sortOrder: input.sortOrder,
    updatedAt: new Date(),
  };
}