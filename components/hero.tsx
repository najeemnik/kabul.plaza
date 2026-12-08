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

  const fallbackImage = !image || image === failedImage;
  const backgroundImage = fallbackImage ? "/images/samples/architectural-hero-concept.jpg" : image;
  const showVideo = Boolean(video && video !== failedVideo && !reducedMotion && !paused);

  return <section id="hero" aria-label={c.eyebrow} className="relative isolate overflow-hidden bg-[#253e38] text-white" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setHovered(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false); }}>
    <Image key={backgroundImage} src={backgroundImage} alt="" fill priority sizes="100vw" unoptimized onError={() => setFailedImage(backgroundImage)} className="kp-hero-fade -z-10 object-cover object-center" />
    {showVideo ? <video key={video} aria-hidden="true" className="kp-hero-fade absolute inset-0 -z-10 h-full w-full object-cover" autoPlay muted loop playsInline preload="metadata" poster={image ?? undefined} onError={() => setFailedVideo(video || "")}><source src={video || undefined} /></video> : null}
    <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(20,34,29,.78),rgba(20,34,29,.38)_56%,rgba(20,34,29,.12)),linear-gradient(0deg,rgba(20,34,29,.75),transparent_55%)] rtl:bg-[linear-gradient(270deg,rgba(20,34,29,.78),rgba(20,34,29,.38)_56%,rgba(20,34,29,.12)),linear-gradient(0deg,rgba(20,34,29,.75),transparent_55%)]" />
    <div className="kp-container flex min-h-[650px] flex-col justify-between py-8 sm:min-h-[710px] lg:min-h-[min(810px,calc(100svh-116px))] lg:py-10">
      <div className="flex items-center justify-between gap-4 text-[10px] font-semibold tracking-[.16em] text-white/85 uppercase"><span>{c.eyebrow}</span><span className="hidden sm:block">KABUL · AFGHANISTAN</span></div>
      <div className="max-w-4xl py-20 md:py-24">
        <div className="mb-6 flex items-center gap-3 text-[11px] font-semibold tracking-[.15em] text-white/85 uppercase"><span className="h-px w-12 bg-white/70" />KABUL PLAZA</div>
        <h1 className="max-w-4xl font-display text-[clamp(2.8rem,7.1vw,6.9rem)] leading-[1.12] tracking-tight">{slide.title || c.title}</h1>
        <p className="mt-7 max-w-xl text-sm leading-8 text-white/90 sm:text-base md:text-lg">{slide.subtitle || c.intro}</p>
        <div className="mt-9 flex flex-wrap gap-3"><a href="#featured-projects" className="inline-flex min-h-13 items-center gap-8 bg-[#f6f4ed] px-6 py-3 text-sm font-bold text-[#243c35] transition hover:bg-white">{c.projects}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" aria-hidden /></a><a href="#residence-selector" className="inline-flex min-h-13 items-center gap-3 border border-white/70 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">{c.available}</a><button type="button" onClick={() => openResource("contact")} className="inline-flex min-h-13 items-center gap-3 border border-white/70 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">{c.contact}</button>{cta && slide.ctaLabel ? <a href={cta} className="inline-flex min-h-12 items-center gap-2 px-3 text-sm font-semibold underline underline-offset-4">{slide.ctaLabel}</a> : null}</div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-5 border-t border-white/35 pt-5">
        <div className="flex items-center gap-3"><span className="text-[10px] font-semibold tracking-[.16em] text-white/80 uppercase">{c.slide}</span><span className="nums-latin text-sm">{String(active + 1).padStart(2, "0")} <span className="text-white/60">/ {String(slides.length).padStart(2, "0")}</span></span>{slides.length > 1 ? <><button type="button" aria-label={c.previous} onClick={() => setIndex((active + slides.length - 1) % slides.length)} className="grid h-10 w-10 place-items-center rounded-full border border-white/50 hover:bg-white/10"><ChevronLeft className="h-4 w-4" /></button><button type="button" aria-label={c.next} onClick={() => setIndex((active + 1) % slides.length)} className="grid h-10 w-10 place-items-center rounded-full border border-white/50 hover:bg-white/10"><ChevronRight className="h-4 w-4" /></button></> : null}{(slides.length > 1 || video) && !reducedMotion ? <button type="button" aria-label={paused ? c.play : c.pause} onClick={() => setPaused(!paused)} className="grid h-10 w-10 place-items-center rounded-full border border-white/50 hover:bg-white/10">{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</button> : null}</div>
        <div className="flex flex-col items-start gap-2 sm:items-end">{fallbackImage && !showVideo ? <span className="bg-[#172b25]/85 px-2 py-1 text-[10px] font-medium text-white">{c.conceptLabel}</span> : null}{databaseAvailable ? <div className="flex items-center gap-3 text-sm"><span className="nums-latin text-xl">{String(projectList.length).padStart(2, "0")}</span><span className="text-xs text-white/85">{c.published}</span><ArrowDown className="h-4 w-4 text-white/80" aria-hidden /></div> : null}</div>
      </div>
    </div>
  </section>;
}
