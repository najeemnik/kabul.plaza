"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { homeCopy } from "@/lib/home-copy";
import { safeHref, safeImageSrc, useSiteContent } from "@/lib/site-content";

export function Hero({ databaseAvailable = true }: { databaseAvailable?: boolean }) {
  const { lang } = useI18n();
  const { projectList, openResource } = useUI();
  const { content } = useSiteContent();
  const c = homeCopy[lang];
  const managed = (content.hero?.slides ?? []).filter(slide => slide.title);
  const fromProjects = projectList.filter(project => project.image !== "/images/project-placeholder.svg").slice(0, 4).map(project => ({ title: project.name[lang], subtitle: project.location[lang], image: project.image, video: "", ctaLabel: c.detail, ctaHref: `/projects/${encodeURIComponent(project.slug || project.id)}?lang=${lang}` }));
  const slides = managed.length ? managed : fromProjects.length ? fromProjects : [{ title: c.title, subtitle: c.intro, image: "", video: "", ctaLabel: "", ctaHref: "" }];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [failedImage, setFailedImage] = useState("");
  const [failedVideo, setFailedVideo] = useState("");
  const active = index % slides.length;
  const slide = slides[active];
  const image = safeImageSrc(slide.image);
  const video = slide.video && /^\/api\/media\/file\/videos\/[a-zA-Z0-9-]+\.(mp4|webm)$/.test(slide.video) ? slide.video : null;
  const cta = safeHref(slide.ctaHref);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    const frame = requestAnimationFrame(update);
    query.addEventListener("change", update);
    return () => { cancelAnimationFrame(frame); query.removeEventListener("change", update); };
  }, []);
  useEffect(() => {
    if (paused || hovered || reducedMotion || slides.length < 2) return;
    const timer = window.setInterval(() => setIndex(current => (current + 1) % slides.length), 7000);
    return () => window.clearInterval(timer);
  }, [paused, hovered, reducedMotion, slides.length]);

  return <section id="hero" aria-label={c.eyebrow} className="relative isolate overflow-hidden bg-[#263b37] text-white" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setHovered(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false); }}>
    <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_25%,#71877a_0%,#344d46_35%,#203831_85%)]" />
    {image && image !== failedImage ? <Image key={image} src={image} alt="" fill priority sizes="100vw" unoptimized onError={() => setFailedImage(image)} className="kp-hero-fade -z-10 object-cover object-center" /> : null}
    {video && video !== failedVideo && !reducedMotion && !paused ? <video key={video} aria-hidden="true" className="kp-hero-fade absolute inset-0 -z-10 h-full w-full object-cover" autoPlay muted loop playsInline preload="metadata" poster={image ?? undefined} onError={() => setFailedVideo(video)}><source src={video} /></video> : null}
    <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(17,32,30,.86),rgba(17,32,30,.55)_55%,rgba(17,32,30,.28)),linear-gradient(0deg,rgba(17,32,30,.65),transparent_50%)] rtl:bg-[linear-gradient(270deg,rgba(17,32,30,.86),rgba(17,32,30,.55)_55%,rgba(17,32,30,.28)),linear-gradient(0deg,rgba(17,32,30,.65),transparent_50%)]" />
    <div className="kp-container flex min-h-[620px] flex-col justify-between py-9 sm:min-h-[690px] lg:min-h-[720px] lg:py-11">
      <div className="flex items-center justify-between gap-4 text-[10px] font-semibold tracking-[.18em] text-white/80 uppercase"><span>{c.eyebrow}</span><span className="hidden sm:block">KABUL · AFGHANISTAN</span></div>
      <div className="max-w-3xl py-20 md:py-24">
        <div className="mb-6 flex items-center gap-3 text-xs font-semibold tracking-[.16em] text-[#d8e4da] uppercase"><span className="h-px w-10 bg-[#b7c9b6]" />{c.eyebrow}</div>
        <h1 className="max-w-3xl font-display text-[2.7rem] leading-[1.18] tracking-tight sm:text-6xl lg:text-[5rem]">{slide.title || c.title}</h1>
        <p className="mt-6 max-w-xl text-sm leading-8 text-white/90 sm:text-base md:text-lg">{slide.subtitle || c.intro}</p>
        <div className="mt-9 flex flex-wrap gap-3"><a href="#featured-projects" className="inline-flex min-h-12 items-center gap-3 bg-[#f6f4ed] px-6 py-3 text-sm font-bold text-[#243c35] transition hover:bg-white">{c.projects}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" aria-hidden /></a><button type="button" onClick={() => openResource("contact")} className="inline-flex min-h-12 items-center gap-3 border border-white/65 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">{c.contact}</button>{cta && slide.ctaLabel ? <a href={cta} className="inline-flex min-h-12 items-center gap-2 px-3 text-sm font-semibold underline underline-offset-4">{slide.ctaLabel}</a> : null}</div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-6 border-t border-white/25 pt-6">
        <div className="flex items-center gap-4"><span className="text-[10px] font-semibold tracking-[.18em] text-white/75 uppercase">{c.slide}</span><span className="nums-latin text-sm">{String(active + 1).padStart(2, "0")} <span className="text-white/50">/ {String(slides.length).padStart(2, "0")}</span></span>{slides.length > 1 ? <><button type="button" aria-label={c.previous} onClick={() => setIndex((active + slides.length - 1) % slides.length)} className="grid h-10 w-10 place-items-center border border-white/35 hover:bg-white/10"><ChevronLeft className="h-4 w-4" /></button><button type="button" aria-label={c.next} onClick={() => setIndex((active + 1) % slides.length)} className="grid h-10 w-10 place-items-center border border-white/35 hover:bg-white/10"><ChevronRight className="h-4 w-4" /></button></> : null}{(slides.length > 1 || video) && !reducedMotion ? <button type="button" aria-label={paused ? c.play : c.pause} onClick={() => setPaused(!paused)} className="grid h-10 w-10 place-items-center border border-white/35 hover:bg-white/10">{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</button> : null}</div>
        {databaseAvailable ? <div className="flex items-center gap-4 text-sm"><span className="nums-latin font-display text-3xl">{String(projectList.length).padStart(2, "0")}</span><span className="max-w-28 text-xs leading-5 text-white/80">{c.published}</span><ArrowDown className="h-4 w-4 text-white/70" aria-hidden /></div> : null}
      </div>
    </div>
  </section>;
}
