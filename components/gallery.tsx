"use client";

import { SectionBackground } from "./section-background";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Images,
  Play,
  X,
} from "lucide-react";
import { youtubeId } from "@/lib/youtube";
import { useI18n } from "@/lib/i18n";
import { safeImageSrc, useSiteContent } from "@/lib/site-content";
import { Pill, Reveal, SectionHeading, cn } from "./ui";

type Category = "exteriors" | "interiors" | "masterplan";

const galleryImages: { src: string; category: Category; caption: number }[] = [
  { src: "/images/hero-tower.jpg", category: "exteriors", caption: 0 },
  { src: "/images/hero-courtyard.jpg", category: "exteriors", caption: 1 },
  { src: "/images/hero-residence.jpg", category: "interiors", caption: 2 },
  { src: "/images/hero-masterplan.jpg", category: "masterplan", caption: 3 },
  { src: "/images/gallery-exterior-1.jpg", category: "exteriors", caption: 4 },
  { src: "/images/gallery-exterior-2.jpg", category: "exteriors", caption: 5 },
  { src: "/images/community-ansari.jpg", category: "exteriors", caption: 9 },
  { src: "/images/community-wazir.jpg", category: "exteriors", caption: 10 },
  { src: "/images/community-karte.jpg", category: "exteriors", caption: 11 },
  { src: "/images/community-gul.jpg", category: "exteriors", caption: 12 },
];

type Filter = "all" | Category;

type GalleryEntry = {
  src: string;
  category: Category;
  caption: string;
  alt: string;
};

export function Gallery() {
  const { t, ta, lang } = useI18n();
  const { content, settings } = useSiteContent();
  const captions = ta<string[]>("gallery.captions");
  const [videoPlaying, setVideoPlaying] = useState(false);
  // YouTube’s public IFrame API example is a clearly labelled temporary sample.
  // A saved empty URL disables it; a saved URL replaces it.
  const sampleVideo = content.gallery?.youtubeUrl === undefined;
  const videoId = sampleVideo ? "M7lc1UVf-VE" : youtubeId(content.gallery?.youtubeUrl ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const galleryDuration = Math.round(
    (settings.slideshow?.gallerySeconds ?? 5.2) * 1000,
  );

  const sourceItems = useMemo<GalleryEntry[]>(() => {
    const managed = (content.gallery?.items ?? []).flatMap((item, itemIndex) => {
      const src = safeImageSrc(item.image);
      if (!src) return [];
      return [
        {
          src,
          category: item.category,
          caption: item.caption || `Kabul Plaza · ${itemIndex + 1}`,
          alt: item.imageAlt || item.caption || `Kabul Plaza · ${itemIndex + 1}`,
        },
      ];
    });
    if (managed.length) return managed;
    return galleryImages.map((item) => ({
      src: item.src,
      category: item.category,
      caption: captions[item.caption] ?? "Kabul Plaza",
      alt: captions[item.caption] ?? "Kabul Plaza",
    }));
  }, [captions, content.gallery]);

  const items = useMemo(
    () =>
      filter === "all"
        ? sourceItems
        : sourceItems.filter((item) => item.category === filter),
    [filter, sourceItems],
  );

  const current = items[index] ?? items[0];

  const goTo = useCallback(
    (next: number) => {
      setIndex((next + items.length) % items.length);
    },
    [items.length],
  );

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  useEffect(() => {
    if (paused || lightbox || items.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((value) => (value + 1) % items.length);
    }, galleryDuration);
    return () => window.clearInterval(timer);
  }, [paused, lightbox, items.length, index, galleryDuration]);

  useEffect(() => {
    if (!lightbox) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(false);
      if (event.key === "ArrowLeft") prev();
      if (event.key === "ArrowRight") next();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [lightbox, next, prev]);

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: t("gallery.all") },
    { id: "exteriors", label: t("gallery.exteriors") },
    { id: "interiors", label: t("gallery.interiors") },
    { id: "masterplan", label: t("gallery.masterplan") },
  ];

  return (
    <section id="gallery" className="kp-section-with-background bg-canvas py-20 md:py-28" aria-labelledby="gallery-title" tabIndex={-1}>
      <SectionBackground section="gallery" />
      <div className="kp-container">
        <Reveal>
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              eyebrow={t("gallery.eyebrow")}
              title={t("gallery.title")}
              subtitle={t("gallery.subtitle")}
              titleId="gallery-title"
            />
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("gallery.eyebrow")}>
              {filters.map((item) => (
                <Pill
                  key={item.id}
                  active={filter === item.id}
                  onClick={() => {
                    setFilter(item.id);
                    setIndex(0);
                  }}
                  aria-pressed={filter === item.id}
                >
                  {item.label}
                </Pill>
              ))}
            </div>
          </div>
        </Reveal>

        {videoId ? (
          <Reveal delay={60}>
            <div className="relative mt-10 aspect-video overflow-hidden rounded-[2rem] bg-slate-brand shadow-[var(--shadow-soft)]">
              {videoPlaying ? (
                <iframe className="absolute inset-0 h-full w-full" src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0${sampleVideo ? "&end=7" : ""}`} title={lang === "fa" ? "ویدیوی کابل پلازا" : lang === "ps" ? "د کابل پلازا ویډیو" : "Kabul Plaza video"} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
              ) : (
                <button type="button" onClick={() => setVideoPlaying(true)} className="group absolute inset-0 flex w-full flex-col items-center justify-center gap-4 text-white">
                  <span className="sr-only">{lang === "fa" ? "پخش ویدیو: " : lang === "ps" ? "ویډیو پیل کړئ: " : "Play video: "}</span>
                  <Image src={sourceItems[0]?.src ?? "/images/hero-tower.jpg"} alt="" fill sizes="(max-width: 1280px) 100vw, 1280px" className="object-cover" />
                  <span className="absolute inset-0 bg-slate-950/45" />
                  <span className="relative grid h-20 w-20 place-items-center rounded-full border border-white/70 bg-black/35 backdrop-blur-md transition-transform group-hover:scale-105"><Play fill="currentColor" className="ms-1 h-8 w-8" /></span>
                  <span className="relative text-lg font-semibold">{sampleVideo ? (lang === "fa" ? "ویدیوی نمونهٔ یوتیوب — قابل تغییر در مدیریت" : lang === "ps" ? "د یوټیوب نمونه ویډیو" : "YouTube sample video — replace in Admin") : (lang === "fa" ? "ویدیوی کابل پلازا" : lang === "ps" ? "د کابل پلازا ویډیو" : "Discover Kabul Plaza")}</span>
                </button>
              )}
            </div>
          </Reveal>
        ) : null}

        <Reveal delay={80}>
          <div
            className="mt-10"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={() => setPaused(false)}
          >
            <div className="relative overflow-hidden rounded-[2rem] border border-card-border bg-limestone shadow-[0_30px_80px_-48px_rgba(30,41,59,0.4)]">
              <div className="relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-[16/9]">
                {items.map((item, itemIndex) => (
                  <div
                    key={item.src}
                    className={cn(
                      "absolute inset-0 kp-soft-crossfade",
                      itemIndex === index ? "opacity-100" : "pointer-events-none opacity-0",
                    )}
                    aria-hidden={itemIndex !== index}
                  >
                    <Image
                      src={item.src}
                      alt={item.alt}
                      fill
                      sizes="(max-width: 1280px) 100vw, 1280px"
                      className="kp-parallax-media object-cover"
                      data-kp-parallax="0.075"
                      priority={itemIndex === 0}
                    />
                  </div>
                ))}
                <div className="kp-scrim pointer-events-none absolute inset-0" aria-hidden />

                <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-4 md:p-6">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/85 px-3.5 py-1.5 text-[11px] font-bold text-slate-brand backdrop-blur">
                    <Images className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                    {t(`gallery.${current?.category ?? "exteriors"}`)}
                  </span>
                  <span className="nums-latin rounded-full border border-white/50 bg-slate-brand/35 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur">
                    {index + 1} / {items.length}
                  </span>
                </div>

                <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-5 md:flex-row md:items-end md:justify-between md:p-7">
                  <p className="max-w-2xl text-sm font-medium leading-7 text-white drop-shadow-sm md:text-base">
                    {current?.caption ?? ""}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      aria-label={t("gallery.prev")}
                      onClick={prev}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/30"
                    >
                      <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label={t("gallery.next")}
                      onClick={next}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/30"
                    >
                      <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightbox(true)}
                      className="inline-flex h-10 items-center gap-2 rounded-full border border-white/70 bg-white/90 px-4 text-xs font-bold text-slate-brand backdrop-blur transition-colors hover:bg-white"
                    >
                      <Expand className="h-4 w-4" aria-hidden />
                      {t("gallery.open")}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="kp-scrollbar mt-4 flex gap-3 overflow-x-auto pb-2"
              role="tablist"
              aria-label={t("gallery.eyebrow")}
            >
              {items.map((item, itemIndex) => (
                <button
                  key={item.src}
                  type="button"
                  role="tab"
                  aria-selected={itemIndex === index}
                  aria-label={item.caption || `Image ${itemIndex + 1}`}
                  onClick={() => setIndex(itemIndex)}
                  className={cn(
                    "relative h-20 w-28 shrink-0 overflow-hidden rounded-2xl border transition-all duration-300 md:h-24 md:w-36",
                    itemIndex === index
                      ? "border-sage-brand ring-2 ring-sage-tint"
                      : "border-card-border opacity-70 hover:opacity-100",
                  )}
                >
                  <Image
                    src={item.src}
                    alt=""
                    fill
                    sizes="144px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        </Reveal>
      </div>

      {lightbox && current ? createPortal(
        <div
          className="kp-lightbox fixed inset-0 z-[100] flex flex-col bg-[#F4F3EE]/97 p-4 backdrop-blur-md md:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={t("gallery.open")}
        >
          <div className="flex items-center justify-between gap-4 text-slate-brand">
            <p className="nums-latin text-xs font-semibold text-ink-muted">
              {index + 1} / {items.length}
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => setLightbox(false)}
              aria-label={t("gallery.close")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-card-border bg-white text-slate-brand transition-colors hover:border-sage-brand hover:bg-sage-tint"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center py-4">
            <div className="relative h-full w-full max-w-6xl">
              <Image
                key={current.src}
                src={current.src}
                alt={current?.alt ?? "Kabul Plaza"}
                fill
                sizes="100vw"
                className="object-contain"
                priority
              />
            </div>
            <button
              type="button"
              aria-label={t("gallery.prev")}
              onClick={prev}
              className="absolute start-0 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-card-border bg-white text-slate-brand shadow-sm transition-colors hover:border-sage-brand hover:bg-sage-tint md:start-4"
            >
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={t("gallery.next")}
              onClick={next}
              className="absolute end-0 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-card-border bg-white text-slate-brand shadow-sm transition-colors hover:border-sage-brand hover:bg-sage-tint md:end-4"
            >
              <ChevronRight className="h-5 w-5 rtl:rotate-180" aria-hidden />
            </button>
          </div>

          <p className="mx-auto max-w-3xl pb-2 text-center text-xs leading-6 text-ink-secondary md:text-sm">
            {current?.caption ?? ""}
          </p>
        </div>, document.body
      ) : null}
    </section>
  );
}

export { galleryImages };