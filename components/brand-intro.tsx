"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { BrandLockup } from "./brand-logo";
import { useI18n } from "@/lib/i18n";
import { INTRO_SESSION_KEY } from "@/lib/public-constants";

const INTRO_IMAGES = [
  "/images/hero-tower.jpg",
  "/images/hero-courtyard.jpg",
  "/images/hero-residence.jpg",
  "/images/hero-masterplan.jpg",
];
const STEP_MS = 1450;
const LAST_HOLD_MS = 1850;

/**
 * A once-per-browser "Timed Cards Opening": full-bleed photographs begin as a
 * small deck, then open one at a time until the final card gives way to the
 * homepage. It is decorative, skippable and removed for reduced motion.
 */
export function BrandIntro() {
  const { t, ta, dir } = useI18n();
  const [visible, setVisible] = useState(true);
  const [started, setStarted] = useState(false);
  const [active, setActive] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const skipRef = useRef<HTMLButtonElement>(null);
  const translatedSlides = ta<{ title: string; caption: string }[]>("hero.slides");
  const slides = useMemo(
    () =>
      INTRO_IMAGES.map((image, index) => ({
        image,
        title: translatedSlides[index]?.title ?? t("hero.brand"),
        caption: translatedSlides[index]?.caption ?? t("hero.subtitle"),
      })),
    [t, translatedSlides],
  );

  const dismiss = useCallback((immediate = false) => {
    setLeaving(true);
    window.setTimeout(
      () => setVisible(false),
      immediate ? 0 : 900,
    );
  }, []);

  useEffect(() => {
    let previousOverflow = "";
    try {
      if (window.localStorage.getItem(INTRO_SESSION_KEY) === "seen") {
        const frame = window.requestAnimationFrame(() => setVisible(false));
        return () => window.cancelAnimationFrame(frame);
      }
      window.localStorage.setItem(INTRO_SESSION_KEY, "seen");
    } catch {
      // Storage can be unavailable in hardened browser contexts.
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = window.requestAnimationFrame(() => setVisible(false));
      return () => window.cancelAnimationFrame(frame);
    }

    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.classList.add("kp-intro-active");
    const timers = [
      window.setTimeout(() => setStarted(true), 360),
      ...INTRO_IMAGES.map((_, index) =>
        window.setTimeout(() => setActive(index), 760 + index * STEP_MS),
      ),
      window.setTimeout(
        () => setLeaving(true),
        760 + (INTRO_IMAGES.length - 1) * STEP_MS + LAST_HOLD_MS,
      ),
      window.setTimeout(
        () => setVisible(false),
        760 + (INTRO_IMAGES.length - 1) * STEP_MS + LAST_HOLD_MS + 950,
      ),
    ];
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      document.documentElement.classList.remove("kp-intro-active");
      document.body.style.overflow = previousOverflow;
    };
  }, [dismiss]);

  useEffect(() => {
    if (!visible) {
      document.documentElement.classList.remove("kp-intro-active");
      document.body.style.overflow = "";
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss(true);
      // The opening is modal: its only action is the visible skip control.
      if (event.key === "Tab") {
        event.preventDefault();
        skipRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dismiss, visible]);

  if (!visible) return null;
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  const activeSlide = slides[active] ?? slides[0];

  return (
    <div
      data-brand-intro
      role="dialog"
      aria-modal="true"
      aria-label={t("hero.eyebrow")}
      className={`kp-timed-intro fixed inset-0 z-[120] overflow-hidden bg-[#0c1119] text-white ${
        leaving ? "kp-timed-intro--leaving" : ""
      }`}
    >
      <div className="kp-timed-intro__ambient" aria-hidden />
      <div className="kp-timed-intro__grain" aria-hidden />
      <p className="kp-timed-intro__watermark" aria-hidden>
        KABUL PLAZA
      </p>

      <div className="kp-timed-intro__top">
        <BrandLockup
          name={t("hero.brand")}
          subtitle={t("footer.slogan")}
          tone="dark"
          priority
        />
        <button
          ref={skipRef}
          type="button"
          autoFocus
          onClick={() => dismiss(true)}
          className="kp-timed-intro__skip"
        >
          <span>{t("common.skipIntro")}</span>
          <X className="h-3.5 w-3.5 sm:hidden" aria-hidden />
          <Arrow className="hidden h-3.5 w-3.5 sm:block" aria-hidden />
        </button>
      </div>

      <div className="kp-timed-intro__stage" aria-hidden>
        {slides.map((slide, index) => {
          const offset = index - active;
          const state =
            started && index === active
              ? "active"
              : index < active
                ? "past"
                : "upcoming";
          return (
            <div
              key={slide.image}
              data-state={state}
              style={{ "--kp-card-offset": Math.max(0, offset) } as React.CSSProperties}
              className="kp-timed-card"
            >
              <Image
                src={slide.image}
                alt=""
                fill
                priority={index === 0}
                sizes="100vw"
                className="object-cover"
              />
              <span className="kp-timed-card__shade" aria-hidden />
              <span className="kp-timed-card__number nums-latin">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
          );
        })}
      </div>

      <div className="kp-timed-intro__copy" key={`${active}-${dir}`}>
        <p className="kp-timed-intro__eyebrow">
          <span aria-hidden />
          {t("hero.eyebrow")}
        </p>
        <h1>{activeSlide?.title}</h1>
        <p className="kp-timed-intro__caption">{activeSlide?.caption}</p>
      </div>

      <div className="kp-timed-intro__bottom">
        <div className="kp-timed-intro__progress" aria-hidden>
          {slides.map((slide, index) => (
            <span key={slide.image} data-active={index === active}>
              <i style={{ animationDuration: `${STEP_MS}ms` }} />
            </span>
          ))}
        </div>
        <p className="nums-latin">
          {String(active + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
        </p>
      </div>
    </div>
  );
}

export { INTRO_SESSION_KEY };