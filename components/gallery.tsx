"use client";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { homeCopy } from "@/lib/home-copy";
import { AdvancedGallery } from "./advanced-gallery";

export function Gallery() {
  const { lang } = useI18n(); const { projectList } = useUI(); const c = homeCopy[lang];
  return <section id="gallery" tabIndex={-1} className="bg-white py-20 md:py-28" aria-labelledby="gallery-title"><div className="kp-container"><p className="text-[11px] font-bold tracking-[.18em] text-sage-brand uppercase">04 / {c.gallery}</p><h2 id="gallery-title" className="mt-4 font-display text-3xl text-slate-brand md:text-5xl">{c.gallery}</h2><AdvancedGallery projects={projectList} /></div></section>;
}
