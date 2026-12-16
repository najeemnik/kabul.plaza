/** Optional per-language overrides for the fixed homepage hero text. */
export const HERO_COPY_KEYS = [
  "eyebrow", "brand", "headline", "galleryButton", "mapButton", "buildButton",
  "communitiesValue", "communitiesLabel", "warrantyValue", "warrantySuffix",
  "warrantyLabel", "deedsValue", "deedsSuffix", "deedsLabel",
] as const;
export type HeroCopyKey = (typeof HERO_COPY_KEYS)[number];
export type HeroCopy = Record<HeroCopyKey, string>;
export function emptyHeroCopy(): HeroCopy {
  return Object.fromEntries(HERO_COPY_KEYS.map((key) => [key, ""])) as HeroCopy;
}
export const HERO_COPY_MAX: Record<HeroCopyKey, number> = {
  eyebrow: 150, brand: 80, headline: 180, galleryButton: 60, mapButton: 60,
  buildButton: 60, communitiesValue: 16, communitiesLabel: 80,
  warrantyValue: 16, warrantySuffix: 12, warrantyLabel: 80,
  deedsValue: 16, deedsSuffix: 12, deedsLabel: 80,
};
