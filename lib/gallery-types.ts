import type { Lang } from "@/data/projects";
export const mediaCategories = ["exterior", "interior", "apartments", "lobby", "facilities", "construction", "other"] as const;
export type MediaCategory = typeof mediaCategories[number];
export interface GalleryMedia {
  id: number;
  kind: "image" | "video";
  url: string;
  thumbnailUrl: string | null;
  posterUrl: string | null;
  posterCredit: string;
  category: MediaCategory;
  alt: Record<Lang, string>;
  credit: string;
  width: number | null;
  height: number | null;
}
