"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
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
import { Button, Reveal, buttonClasses, cn } from "./ui";

const SLIDE_DURATION = 6500;

const slideImages = [
  "/images/hero-tower.jpg",
  "/images/hero-courtyard.jpg",
  "/images/hero-residence.jpg",
  "/images/hero-masterplan.jpg",
];

export function Hero() {
  const { t, ta, lang } = useI18n();
  const { projectList, scrollTo, openLand, selectProject } = useUI();
  const { content } = useSiteContent();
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
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef<number | null>(null);
  const activeIndex = index % slideCount;
  const activeProject = projectList.length
    ? projectList[activeIndex % projectList.length]
    : null;
  const activeCtaHref = safeHref(managedSlides[activeIndex]?.ctaHref);
  const activeCtaLabel =
    managedSlides[activeIndex]?.ctaLabel || t("hero.explore");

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
    }, SLIDE_DURATION);
    return () => window.clearInterval(timer);
  }, [paused, index, slideCount]);

  const explore = (slideIndex: number) => {
    if (!projectList.length) return;
    selectProject(projectList[slideIndex % projectList.length].id, true);
  };

  return (
    <section id="hero" className="relative overflow-hidden" aria-label={t("hero.eyebrow")}>
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        aria-hidden
        style={{
          background:
            "radial-gradient(60rem 32rem at 85% -10%, rgba(46,90,80,0.08), transparent 60%), radial-gradient(48rem 28rem at -10% 20%, rgba(35,51,66,0.06), transparent 60%)",
        }}
      />
      <div className="kp-container grid items-center gap-10 py-12 md:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
        <Reveal className="lg:col-span-5">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-sage-brand" aria-hidden />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-sage-brand">
              {t("hero.eyebrow")}
            </span>
          </div>
          <h1 className="mt-5 font-display text-[2.6rem] leading-[1.08] text-slate-brand sm:text-5xl lg:text-[3.4rem]">
            {lang === "en" ? (
              <>
                {t("hero.titleA")}{" "}
                <span className="relative whitespace-nowrap text-sage-brand">
                  {t("hero.titleB")}
                  <svg
                    className="absolute -bottom-2 start-0 w-full text-sage-border"
                    viewBox="0 0 300 12"
                    fill="none"
                    aria-hidden
                  >
                    <path
                      d="M2 9C60 3 180 2 298 7"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <span className="mt-3 block text-base font-medium tracking-wide text-ink-secondary sm:text-lg">
                  {t("hero.eyebrow")}
                </span>
              </>
            ) : (
              <>
                {t("hero.titleA")}{" "}
                <span className="text-sage-brand">{t("hero.titleB")}</span>
                <span className="mt-3 block text-xl font-bold text-ink-secondary sm:text-2xl">
                  {t("hero.brand")}
                </span>
              </>
            )}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-8 text-ink-secondary md:text-lg">
            {t("hero.subtitle")}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button arrow onClick={() => scrollTo("gallery")}>
              <Images className="h-4 w-4" aria-hidden />
              {t("hero.ctaGallery")}
            </Button>
            <Button variant="outline" onClick={() => scrollTo("communities")}>
              <Map className="h-4 w-4" aria-hidden />
              {t("hero.ctaMap")}
            </Button>
            <Button variant="sage" onClick={() => openLand("build")}>
              <Building2 className="h-4 w-4" aria-hidden />
              {t("hero.ctaBuild")}
            </Button>
          </div>

          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-divider pt-7">
            <div>
              <dt className="sr-only">{t("hero.statCommunities")}</dt>
              <dd className="nums-latin text-2xl font-bold text-slate-brand md:text-3xl">
                {projectList.length}
              </dd>
              <dd className="mt-1 text-[11px] leading-5 text-ink-muted md:text-xs">
                {t("hero.statCommunities")}
              </dd>
            </div>
            <div>
              <dt className="sr-only">{t("hero.statWarranty")}</dt>
              <dd className="nums-latin text-2xl font-bold text-slate-brand md:text-3xl">
                2<span className="text-sage-brand">{t("hero.yearShort")}</span>
              </dd>
              <dd className="mt-1 text-[11px] leading-5 text-ink-muted md:text-xs">
                {t("hero.statWarranty")}
              </dd>
            </div>
            <div>
              <dt className="sr-only">{t("hero.statDeeds")}</dt>
              <dd className="nums-latin text-2xl font-bold text-slate-brand md:text-3xl">
                100<span className="text-sage-brand">%</span>
              </dd>
              <dd className="mt-1 text-[11px] leading-5 text-ink-muted md:text-xs">
                {t("hero.statDeeds")}
              </dd>
            </div>
          </dl>
        </Reveal>

        <Reveal className="lg:col-span-7" delay={120}>
          <div
            className="group relative"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={() => setPaused(false)}
          >
            <div
              className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-card-border bg-limestone shadow-[0_30px_80px_-40px_rgba(30,41,59,0.35)] sm:aspect-[16/11] lg:aspect-[4/3] xl:aspect-[16/12]"
              role="group"
              aria-roledescription="carousel"
              aria-label={t("hero.eyebrow")}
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
              {slides.map((_slide, slideIndex) => {
                const src = slideSources[slideIndex];
                const active = slideIndex === activeIndex;
                return (
                  <div
                    key={`${src}-${slideIndex}`}
                    className={cn(
                      "absolute inset-0 transition-opacity duration-1000 ease-out",
                      active ? "opacity-100" : "pointer-events-none opacity-0",
                    )}
                    aria-hidden={!active}
                  >
                    <div
                      key={`${src}-${active}`}
                      className={cn("absolute inset-0", active && "kp-kenburns")}
                    >
                      <Image
                        src={src}
                        alt={slides[slideIndex]?.title ?? "Kabul Plaza"}
                        fill
                        priority={slideIndex === 0}
                        sizes="(max-width: 1024px) 100vw, 58vw"
                        className="object-cover"
                      />
                    </div>
                  </div>
                );
              })}
              <div className="kp-scrim pointer-events-none absolute inset-0" aria-hidden />

              <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-5 md:p-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/85 px-3.5 py-1.5 text-[11px] font-bold text-slate-brand shadow-sm backdrop-blur">
                  <BadgeCheck className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                  {activeProject?.serial ?? "KP"}
                </span>
                <span className="nums-latin inline-flex items-center gap-1 rounded-full border border-white/50 bg-slate-brand/35 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur">
                  {String(activeIndex + 1).padStart(2, "0")} / {String(slideCount).padStart(2, "0")}
                </span>
              </div>

              <div className="absolute inset-x-0 bottom-0 p-5 md:p-7">
                <p className="max-w-lg text-lg font-semibold leading-7 text-white drop-shadow-sm md:text-xl">
                  {slides[activeIndex]?.title}
                </p>
                <p className="mt-1.5 max-w-xl text-xs leading-6 text-white/90 md:text-sm">
                  {slides[activeIndex]?.caption}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {activeCtaHref ? (
                    <a href={activeCtaHref} className={buttonClasses("light", "sm")}>
                      {activeCtaLabel}
                      <ArrowLeft className="hidden h-3.5 w-3.5 rtl:block" aria-hidden />
                      <ArrowRight className="h-3.5 w-3.5 rtl:hidden" aria-hidden />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => explore(activeIndex)}
                      className={buttonClasses("light", "sm")}
                    >
                      {activeCtaLabel}
                      <ArrowLeft className="hidden h-3.5 w-3.5 rtl:block" aria-hidden />
                      <ArrowRight className="h-3.5 w-3.5 rtl:hidden" aria-hidden />
                    </button>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={t("hero.prev")}
                      onClick={prev}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/60 bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/30"
                    >
                      <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label={t("hero.next")}
                      onClick={next}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/60 bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/30"
                    >
                      <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2.5" role="tablist" aria-label={t("hero.slide")}>
              {slides.map((_slide, slideIndex) => {
                const src = slideSources[slideIndex];
                const active = slideIndex === activeIndex;
                return (
                  <button
                    key={`${src}-${slideIndex}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`${t("hero.slide")} ${slideIndex + 1}: ${slides[slideIndex]?.title ?? ""}`}
                    onClick={() => goTo(slideIndex)}
                    className={cn(
                      "group/thumb relative overflow-hidden rounded-2xl border text-start transition-all duration-300",
                      active
                        ? "border-sage-brand shadow-sm"
                        : "border-card-border hover:border-sage-border",
                    )}
                  >
                    <span className="relative block aspect-[16/8] w-full">
                      <Image
                        src={src}
                        alt=""
                        fill
                        sizes="160px"
                        className="object-cover transition-transform duration-500 group-hover/thumb:scale-105"
                      />
                      <span
                        className={cn(
                          "absolute inset-0 bg-slate-brand/20 transition-colors",
                          active && "bg-slate-brand/0",
                        )}
                        aria-hidden
                      />
                    </span>
                    <span className="block bg-white px-2.5 py-1.5">
                      <span className="block truncate text-[10px] font-semibold text-ink-secondary">
                        {slides[slideIndex]?.title}
                      </span>
                      <span className="mt-1 block h-0.5 overflow-hidden rounded-full bg-divider">
                        {active ? (
                          <span
                            key={`${index}-${paused}`}
                            className="kp-progress block h-full bg-sage-brand"
                            style={{
                              animationDuration: `${SLIDE_DURATION}ms`,
                              animationPlayState: paused ? "paused" : "running",
                            }}
                          />
                        ) : null}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </Reveal>
      </div>

      <div className="border-y border-divider bg-white/60">
        <div className="kp-container flex flex-wrap items-center justify-center gap-x-8 gap-y-3 py-4 text-[11px] font-semibold text-ink-muted md:text-xs">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sage-brand" aria-hidden />
            {t("topbar.trust")}
          </span>
          <span className="hidden h-1 w-1 rounded-full bg-sage-border md:block" aria-hidden />
          <span className="inline-flex items-center gap-2">
            <BadgeCheck className="h-4 w-4 text-sage-brand" aria-hidden />
            {t("communities.deed")}
          </span>
          <span className="hidden h-1 w-1 rounded-full bg-sage-border md:block" aria-hidden />
          <span>{t("topbar.hours")}</span>
        </div>
      </div>
    </section>
  );
}

export { SLIDE_DURATION };