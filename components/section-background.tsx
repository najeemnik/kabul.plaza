"use client";

import Image from "next/image";
import { safeImageSrc, useSiteContent } from "@/lib/site-content";

export function SectionBackground({ section }: { section: "about" | "communities" | "resources" | "land" | "gallery" }) {
  const { content } = useSiteContent();
  const src = safeImageSrc(content.backgrounds?.[section]);
  if (!src) return null;
  return <div className="kp-section-background" aria-hidden><Image src={src} alt="" fill sizes="100vw" className="object-cover" /><span /></div>;
}
