"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BrandFull } from "./brand-logo";
import { useI18n } from "@/lib/i18n";

const INTRO_SESSION_KEY = "kp-brand-intro-v1";

/**
 * A short, once-per-session brand entrance. It never blocks the first paint of
 * the page for returning visitors and is skipped entirely for reduced motion.
 */
export function BrandIntro() {
  const { t, dir } = useI18n();
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  const dismiss = useCallback((immediate = false) => {
    setLeaving(true);
    window.setTimeout(() => setVisible(false), immediate ? 0 : 420);
  }, []);

  useEffect(() => {
    let previousOverflow = "";
    try {
      if (window.sessionStorage.getItem(INTRO_SESSION_KEY) === "seen") {
        const frame = window.requestAnimationFrame(() => setVisible(false));
        return () => window.cancelAnimationFrame(frame);
      }
      window.sessionStorage.setItem(INTRO_SESSION_KEY, "seen");
    } catch {
      // Storage can be unavailable in hardened browser contexts.
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = window.requestAnimationFrame(() => setVisible(false));
      return () => window.cancelAnimationFrame(frame);
    }

    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const leaveTimer = window.setTimeout(() => setLeaving(true), 1750);
    const hideTimer = window.setTimeout(() => {
      setVisible(false);
      document.body.style.overflow = previousOverflow;
    }, 2250);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(hideTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [dismiss]);

  if (!visible) return null;
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  return (
    <div
      data-brand-intro
      role="dialog"
      aria-modal="true"
      aria-label={t("hero.eyebrow")}
      className={`kp-brand-intro fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-canvas ${
        leaving ? "kp-brand-intro--leaving" : ""
      }`}
    >
      <div className="kp-brand-intro__halo" aria-hidden />
      <div className="kp-brand-intro__grain" aria-hidden />
      <div className="relative z-10 flex w-full max-w-lg flex-col items-center px-8 text-center">
        <div className="kp-brand-intro__frame" aria-hidden>
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="kp-brand-intro__mark">
          <BrandFull priority sizes="(max-width: 640px) 260px, 340px" />
        </div>
        <div className="kp-brand-intro__line" aria-hidden />
        <p className="kp-brand-intro__tagline mt-6 text-[10px] font-bold uppercase tracking-[0.32em] text-sage-brand md:text-xs">
          {t("footer.slogan")}
        </p>
        <button
          type="button"
          autoFocus
          onClick={() => dismiss(true)}
          className="kp-brand-intro__skip mt-10 inline-flex items-center gap-2 rounded-full border border-sage-border bg-white/70 px-5 py-2.5 text-xs font-bold text-sage-dark shadow-sm backdrop-blur transition-colors hover:border-sage-brand hover:bg-sage-tint"
        >
          {t("common.skipIntro")}
          <Arrow className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export { INTRO_SESSION_KEY };