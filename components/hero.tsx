"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  ChevronLeft,
  ChevronRight,
  Images,
  Map,
  ShieldCheck,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { safeHref, safeImageSrc, useSiteContent } from "@/lib/site-content";
import { buttonClasses, cn } from "./ui";

const SLIDE_DURATION = 6500;

function localizeHeroDigits(value: string | number, language: "en" | "fa" | "ps") {
  const text = String(value);
  return language === "en" ? text : text.replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

const slideImages = [
  "/images/hero-tower.jpg",
  "/images/hero-courtyard.jpg",
  "/images/hero-residence.jpg",
  "/images/hero-masterplan.jpg",
];

export function Hero() {
  const { t, ta, lang } = useI18n();
  const { projectList, scrollTo, openLand, selectProject } = useUI();
  const { content, settings } = useSiteContent();
  const copy = content.hero?.heroCopy;
  const translatedSlides = ta<{ title: string; caption: string }[]>("hero.slides");
  const managedSlides = (content.hero?.slides ?? []).filter(
    (slide) => slide.title || slide.subtitle || slide.image,
  );
  const slides = managedSlides.length
    ? managedSlides.map((slide) => ({
        title: slide.title,
        caption: slide.subtitle,
      }))
    : translatedSlides;
  const slideSources = slides.map(
    (_slide, slideIndex) =>
      safeImageSrc(managedSlides[slideIndex]?.image) ??
      slideImages[slideIndex % slideImages.length],
  );
  const slideCount = Math.max(1, slides.length);
  const slideDuration = Math.round(
    (settings.slideshow?.heroSeconds ?? SLIDE_DURATION / 1000) * 1000,
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef<number | null>(null);
  const activeIndex = index % slideCount;
  const activeProject = projectList.length
    ? projectList[activeIndex % projectList.length]
    : null;
  const activeCtaHref = safeHref(managedSlides[activeIndex]?.ctaHref);
  const activeCtaLabel = managedSlides[activeIndex]?.ctaLabel || t("hero.explore");

  const goTo = useCallback(
    (next: number) => {
      setIndex((next + slideCount) % slideCount);
    },
    [slideCount],
  );

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slideCount);
    }, slideDuration);
    return () => window.clearInterval(timer);
  }, [paused, index, slideCount, slideDuration]);

  const explore = (slideIndex: number) => {
    if (!projectList.length) return;
    selectProject(projectList[slideIndex % projectList.length].id, true);
  };

  return (
    <section
      id="hero"
      className="relative isolate min-h-[680px] overflow-hidden bg-[#101522] text-white"
      aria-label={copy?.eyebrow || t("hero.eyebrow")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        className="absolute inset-0 -z-20"
        role="group"
        aria-roledescription="carousel"
        aria-label={copy?.eyebrow || t("hero.eyebrow")}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            prev();
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            next();
          }
        }}
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStart.current === null) return;
          const delta =
            (event.changedTouches[0]?.clientX ?? 0) - touchStart.current;
          if (Math.abs(delta) > 45) {
            if (delta > 0) prev();
            else next();
          }
          touchStart.current = null;
        }}
      >
        {slides.map((slide, slideIndex) => {
          const src = slideSources[slideIndex];
          const active = slideIndex === activeIndex;
          return (
            <div
              key={`${src}-${slideIndex}`}
              className={cn(
                "absolute inset-0 kp-soft-crossfade",
                active ? "opacity-100" : "pointer-events-none opacity-0",
              )}
              aria-hidden={!active}
            >
              <div key={`${src}-${active}`} className="kp-hero-parallax absolute inset-0">
                <div className={cn("absolute inset-0", active && "kp-kenburns")}>
                  <Image
                    src={src}
                    alt={
                      managedSlides[slideIndex]?.imageAlt ||
                      slide.title ||
                      "Kabul Plaza"
                    }
                    fill
                    priority={slideIndex === 0}
                    sizes="100vw"
                    className="object-cover object-center"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,13,25,0.88)_0%,rgba(8,13,25,0.68)_43%,rgba(8,13,25,0.2)_100%),linear-gradient(0deg,rgba(8,13,25,0.82)_0%,rgba(8,13,25,0.08)_52%,rgba(8,13,25,0.32)_100%)]"
        aria-hidden
      />

      <div className="kp-container kp-hero-content relative flex min-h-[680px] h-[calc(100svh-116px)] max-h-[960px] flex-col justify-end pb-8 pt-24 md:pb-10 md:pt-28">
        <div className="max-w-4xl">
          <div className="flex items-center gap-3">
            <span className="h-px w-9 bg-[#e2bd67]" aria-hidden />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/75 md:text-[11px]">
              {copy?.eyebrow || t("hero.eyebrow")}
            </span>
          </div>
          <h1 className="mt-5 font-display text-[clamp(2.8rem,7vw,6.4rem)] font-medium leading-[0.98] tracking-[-0.065em] text-white">
            <span className="mb-3 block text-[0.62em] font-semibold tracking-[-0.045em] text-[#e8c97f]">
              {copy?.brand || t("hero.brand")}
            </span>
            <span key={`${activeIndex}-${lang}`} className="block kp-hero-title">
              {copy?.headline || `${t("hero.titleA")} ${t("hero.titleB")}`}
            </span>
          </h1>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-white/80 md:text-base md:leading-8">
            {slides[activeIndex]?.caption || t("hero.subtitle")}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => scrollTo("gallery")} className={buttonClasses("light", "lg")}>
              <Images className="h-4 w-4" aria-hidden />
              {copy?.galleryButton || t("hero.ctaGallery")}
            </button>
            <button
              type="button"
              onClick={() => scrollTo("communities")}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/45 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-white/80 hover:bg-white/20"
            >
              <Map className="h-4 w-4" aria-hidden />
              {copy?.mapButton || t("hero.ctaMap")}
            </button>
            <button
              type="button"
              onClick={() => openLand("build")}
              className="inline-flex items-center gap-2 px-3 py-3 text-sm font-semibold text-white/85 transition-colors hover:text-[#e8c97f]"
            >
              <Building2 className="h-4 w-4" aria-hidden />
              {copy?.buildButton || t("hero.ctaBuild")}
            </button>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-6 border-t border-white/20 pt-6 lg:flex-row lg:items-end lg:justify-between">
          <dl className="grid max-w-2xl grid-cols-3 gap-5">
            <div>
              <dt className="sr-only">{copy?.communitiesLabel || t("hero.statCommunities")}</dt>
              <dd className="nums-latin text-2xl font-semibold text-white md:text-3xl">
                {localizeHeroDigits(copy?.communitiesValue || projectList.length, lang)}
              </dd>
              <dd className="mt-1 text-[10px] leading-5 text-white/65 md:text-[11px]">
                {copy?.communitiesLabel || t("hero.statCommunities")}
              </dd>
            </div>
            <div>
              <dt className="sr-only">{copy?.warrantyLabel || t("hero.statWarranty")}</dt>
              <dd className="nums-latin text-2xl font-semibold text-white md:text-3xl">
                <bdi>{localizeHeroDigits(copy?.warrantyValue || "2", lang)}</bdi><span className="text-[#e8c97f]">{copy?.warrantySuffix || t("hero.yearShort")}</span>
              </dd>
              <dd className="mt-1 text-[10px] leading-5 text-white/65 md:text-[11px]">
                {copy?.warrantyLabel || t("hero.statWarranty")}
              </dd>
            </div>
            <div>
              <dt className="sr-only">{copy?.deedsLabel || t("hero.statDeeds")}</dt>
              <dd className="nums-latin text-2xl font-semibold text-white md:text-3xl">
                <bdi>{localizeHeroDigits(copy?.deedsValue || "100", lang)}</bdi><span className="text-[#e8c97f]">{copy?.deedsSuffix || (lang === "en" ? "%" : "٪")}</span>
              </dd>
              <dd className="mt-1 text-[10px] leading-5 text-white/65 md:text-[11px]">
                {copy?.deedsLabel || t("hero.statDeeds")}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                if (activeCtaHref) window.location.href = activeCtaHref;
                else explore(activeIndex);
              }}
              className="group inline-flex items-center gap-3 text-start"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-white/10 text-white backdrop-blur transition-colors group-hover:bg-white group-hover:text-[#171c35]">
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </span>
              <span>
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#e8c97f]">
                  {activeProject?.serial ?? "KP"}
                </span>
                <span className="mt-0.5 block text-xs font-semibold text-white">
                  {activeCtaLabel}
                </span>
              </span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t("hero.prev")}
                onClick={prev}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/35 text-white transition-colors hover:bg-white hover:text-[#171c35]"
              >
                <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
              </button>
              <span className="nums-latin min-w-14 text-center text-[11px] font-semibold text-white/75" aria-live="polite" dir="ltr">
                {localizeHeroDigits(String(activeIndex + 1).padStart(2, "0"), lang)} / {localizeHeroDigits(String(slideCount).padStart(2, "0"), lang)}
              </span>
              <button
                type="button"
                aria-label={t("hero.next")}
                onClick={next}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/35 text-white transition-colors hover:bg-white hover:text-[#171c35]"
              >
                <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-1.5" role="tablist" aria-label={t("hero.slide")}>
          {slides.map((_slide, slideIndex) => {
            const active = slideIndex === activeIndex;
            return (
              <button
                key={slideIndex}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${t("hero.slide")} ${slideIndex + 1}: ${slides[slideIndex]?.title ?? ""}`}
                onClick={() => goTo(slideIndex)}
                className="group flex-1 py-2"
              >
                <span className="block h-0.5 overflow-hidden rounded-full bg-white/25">
                  {active ? (
                    <span
                      key={`${index}-${paused}`}
                      className="kp-progress block h-full bg-[#e8c97f]"
                      style={{
                        animationDuration: `${slideDuration}ms`,
                        animationPlayState: paused ? "paused" : "running",
                      }}
                    />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative border-t border-white/15 bg-[#0c1220]/85 backdrop-blur">
        <div className="kp-container flex flex-wrap items-center justify-center gap-x-8 gap-y-3 py-4 text-[10px] font-semibold text-white/70 md:text-[11px]">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#e8c97f]" aria-hidden />
            {t("topbar.trust")}
          </span>
          <span className="hidden h-1 w-1 rounded-full bg-[#e8c97f]/60 md:block" aria-hidden />
          <span className="inline-flex items-center gap-2">
            <BadgeCheck className="h-4 w-4 text-[#e8c97f]" aria-hidden />
            {t("communities.deed")}
          </span>
          <span className="hidden h-1 w-1 rounded-full bg-[#e8c97f]/60 md:block" aria-hidden />
          <span>{t("topbar.hours")}</span>
        </div>
      </div>
    </section>
  );
}

export { SLIDE_DURATION };