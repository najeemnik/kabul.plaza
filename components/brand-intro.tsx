"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BrandFull } from "./brand-logo";
import { useI18n } from "@/lib/i18n";

const INTRO_SESSION_KEY = "kp-brand-intro-v2";

/** Once per browser session on public pages; admin and reduced-motion users skip it. */
export function BrandIntro() {
  const { t, dir } = useI18n();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const skipButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const frame = requestAnimationFrame(() => setVisible(false));
      return () => cancelAnimationFrame(frame);
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try { if (sessionStorage.getItem(INTRO_SESSION_KEY) === "seen") return; } catch { /* session storage may be blocked */ }
    const frame = requestAnimationFrame(() => {
      try { sessionStorage.setItem(INTRO_SESSION_KEY, "seen"); } catch { /* the intro still works */ }
      setLeaving(false);
      setVisible(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  useEffect(() => {
    if (!visible) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = "hidden";
    const focusFrame = requestAnimationFrame(() => skipButton.current?.focus());
    const leaveTimer = window.setTimeout(() => setLeaving(true), 1850);
    const hideTimer = window.setTimeout(() => setVisible(false), 2300);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setVisible(false);
      // The skip button is the only focusable control inside this short dialog.
      if (event.key === "Tab") { event.preventDefault(); skipButton.current?.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      window.clearTimeout(leaveTimer);
      window.clearTimeout(hideTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected && previousFocus !== document.body) previousFocus.focus({ preventScroll: true });
    };
  }, [visible]);

  if (!visible) return null;
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  return <div data-brand-intro role="dialog" aria-modal="true" aria-label={t("hero.eyebrow")} className={`kp-brand-intro fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-canvas ${leaving ? "kp-brand-intro--leaving" : ""}`}>
    <div className="kp-brand-intro__halo" aria-hidden />
    <div className="kp-brand-intro__grain" aria-hidden />
    <div className="relative z-10 flex w-full max-w-2xl flex-col items-center px-6 text-center">
      <div className="kp-brand-intro__frame" aria-hidden><span /><span /><span /><span /></div>
      <div className="kp-brand-intro__mark"><BrandFull priority sizes="(max-width: 640px) 82vw, 544px" /></div>
      <div className="kp-brand-intro__line" aria-hidden />
      <button ref={skipButton} type="button" onClick={() => setVisible(false)} className="kp-brand-intro__skip mt-8 inline-flex min-h-11 items-center gap-2 rounded-full border border-sage-border bg-white px-5 py-2.5 text-xs font-bold text-sage-dark shadow-sm transition-colors hover:border-sage-brand hover:bg-sage-tint">{t("common.skipIntro")}<Arrow className="h-3.5 w-3.5" aria-hidden /></button>
    </div>
  </div>;
}
