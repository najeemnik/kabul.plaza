import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://kabulplaza.com",
      lastModified: new Date("2026-12-03"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: "https://kabulplaza.com/about",
      lastModified: new Date("2026-12-15"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];
}
