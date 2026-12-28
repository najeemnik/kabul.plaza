"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

export const INSTANT_SCROLL_EVENT = "kp:instant-scroll";

type InstantScrollDetail = {
  top: number;
};

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Lenis only smooths visitor-driven wheel input. Section navigation dispatches
 * a separate event and is executed immediately, so choosing a destination
 * never turns into a long tour through the page.
 */
function PublicSmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.085,
      smoothWheel: true,
      syncTouch: false,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      respectReducedMotion: true,
    });

    const onInstantScroll = (event: Event) => {
      const custom = event as CustomEvent<InstantScrollDetail>;
      if (!Number.isFinite(custom.detail?.top)) return;
      event.preventDefault();
      lenis.scrollTo(Math.max(0, custom.detail.top), {
        immediate: true,
        force: true,
      });
    };

    // Body overflow is set by the drawer and lightbox, while the opening uses
    // a root class. Lenis keeps its own inertia state, so mirror both locks
    // instead of letting the page move underneath a modal.
    const syncScrollLock = () => {
      const locked =
        document.documentElement.classList.contains("kp-intro-active") ||
        document.body.style.overflow === "hidden";
      if (locked) lenis.stop();
      else lenis.start();
    };
    const lockObserver = new MutationObserver(syncScrollLock);
    lockObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    lockObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["style"],
    });
    syncScrollLock();

    window.addEventListener(INSTANT_SCROLL_EVENT, onInstantScroll);
    return () => {
      window.removeEventListener(INSTANT_SCROLL_EVENT, onInstantScroll);
      lockObserver.disconnect();
      lenis.destroy();
    };
  }, [pathname]);

  return null;
}

/** Sections remain in normal document flow. Once their bottom reaches the
 * viewport they briefly stay in place while the next section rises over them.
 * Tall sections therefore remain fully scrollable, even with dynamic content. */
function LayeredSections() {
  const pathname = usePathname();
  useEffect(() => {
    const main = document.querySelector<HTMLElement>(".kp-layered-main");
    if (!main) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let sections: HTMLElement[] = [];
    let frame = 0;
    const update = () => {
      frame = 0;
      for (const section of sections) {
        const top = Math.min(0, window.innerHeight - section.offsetHeight);
        section.style.setProperty("--kp-stack-top", `${top}px`);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const resize = new ResizeObserver(schedule);
    const collect = () => {
      resize.disconnect();
      for (const node of sections) { node.classList.remove("kp-stack-section"); node.style.removeProperty("--kp-stack-top"); node.style.removeProperty("--kp-stack-order"); }
      sections = motion.matches ? [] : Array.from(main.querySelectorAll<HTMLElement>(":scope > section"));
      sections.forEach((node, index) => {
        node.classList.add("kp-stack-section");
        node.style.setProperty("--kp-stack-order", String(index + 1));
        resize.observe(node);
      });
      schedule();
    };
    // Native focus scrolling can use a pinned section's visual position rather
    // than its position in the document. Restore the real position when a
    // keyboard-focused control is offscreen or covered by a later section.
    let focusFrame = 0;
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('a[href], button, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])')) return;
      const section = target.closest<HTMLElement>(".kp-stack-section");
      if (!section || !main.contains(section)) return;
      cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(() => {
        if (document.activeElement !== target || !target.isConnected) return;
        const rect = target.getBoundingClientRect();
        const x = Math.max(0, Math.min(innerWidth - 1, rect.left + rect.width / 2));
        const y = Math.max(0, Math.min(innerHeight - 1, rect.top + rect.height / 2));
        const hit = document.elementFromPoint(x, y);
        if (rect.top >= 0 && rect.bottom <= innerHeight && hit && (target.contains(hit) || hit.contains(target))) return;
        let top = main.getBoundingClientRect().top + window.scrollY;
        for (const sibling of Array.from(main.children)) {
          if (sibling === section) break;
          if (sibling instanceof HTMLElement) top += sibling.getBoundingClientRect().height;
        }
        top += rect.top - section.getBoundingClientRect().top - innerHeight / 2 + rect.height / 2;
        const jump = new CustomEvent<InstantScrollDetail>(INSTANT_SCROLL_EVENT, { detail: { top }, cancelable: true });
        if (window.dispatchEvent(jump)) window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
      });
    };
    const children = new MutationObserver(collect);
    children.observe(main, { childList: true });
    document.addEventListener("focusin", onFocus);
    motion.addEventListener("change", collect);
    window.addEventListener("resize", schedule);
    collect();
    return () => {
      children.disconnect(); resize.disconnect(); motion.removeEventListener("change", collect); window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", onFocus);
      cancelAnimationFrame(focusFrame); cancelAnimationFrame(frame);
      for (const node of sections) { node.classList.remove("kp-stack-section"); node.style.removeProperty("--kp-stack-top"); node.style.removeProperty("--kp-stack-order"); }
    };
  }, [pathname]);
  return null;
}

/**
 * One shared, read-only measurement pass drives the cinematic layer:
 * hero depth/fade, restrained media parallax and reading progress. It writes
 * transforms only, never layout properties, and switches itself off for
 * reduced-motion visitors.
 */
function ScrollScene() {
  const pathname = usePathname();
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let hero: HTMLElement | null = null;
    let parallaxNodes: HTMLElement[] = [];

    const collect = () => {
      hero = document.querySelector<HTMLElement>("#hero");
      parallaxNodes = Array.from(
        document.querySelectorAll<HTMLElement>("[data-kp-parallax]"),
      );
    };

    const render = () => {
      frame = 0;
      const root = document.documentElement;
      const viewportHeight = Math.max(1, window.innerHeight);
      const distance = Math.max(1, root.scrollHeight - viewportHeight);
      const progress = clamp(window.scrollY / distance);
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`;
      }

      if (reducedMotion.matches) return;

      if (hero) {
        const rect = hero.getBoundingClientRect();
        const travel = clamp(-rect.top / Math.max(1, rect.height));
        hero.style.setProperty("--kp-hero-shift", `${(travel * 72).toFixed(2)}px`);
        hero.style.setProperty(
          "--kp-hero-copy-shift",
          `${(-travel * 30).toFixed(2)}px`,
        );
        hero.style.setProperty(
          "--kp-hero-fade",
          clamp(1 - travel * 1.3).toFixed(3),
        );
        hero.style.setProperty(
          "--kp-hero-scale",
          (1 + travel * 0.035).toFixed(4),
        );
      }

      // Touch layouts keep native scrolling and avoid the extra image work.
      if (window.innerWidth < 768) return;
      for (const node of parallaxNodes) {
        const rect = node.getBoundingClientRect();
        if (rect.bottom < -120 || rect.top > viewportHeight + 120) continue;
        const speed = Number.parseFloat(node.dataset.kpParallax ?? "0.06");
        const localProgress = clamp(
          (viewportHeight - rect.top) / (viewportHeight + rect.height),
        );
        const offset = (0.5 - localProgress) * speed * 160;
        node.style.setProperty("--kp-parallax-y", `${offset.toFixed(2)}px`);
      }
    };

    const requestRender = () => {
      if (!frame) frame = window.requestAnimationFrame(render);
    };

    const refresh = () => {
      collect();
      requestRender();
    };

    const resetMotion = () => {
      if (!reducedMotion.matches) return;
      hero?.style.removeProperty("--kp-hero-shift");
      hero?.style.removeProperty("--kp-hero-copy-shift");
      hero?.style.removeProperty("--kp-hero-fade");
      hero?.style.removeProperty("--kp-hero-scale");
      for (const node of parallaxNodes) {
        node.style.removeProperty("--kp-parallax-y");
      }
    };

    const onMotionChange = () => {
      resetMotion();
      requestRender();
    };

    refresh();
    const routeFrame = window.requestAnimationFrame(refresh);
    window.addEventListener("scroll", requestRender, { passive: true });
    window.addEventListener("resize", refresh);
    window.addEventListener("load", refresh);
    reducedMotion.addEventListener("change", onMotionChange);
    void document.fonts?.ready.then(refresh);

    return () => {
      window.cancelAnimationFrame(routeFrame);
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", requestRender);
      window.removeEventListener("resize", refresh);
      window.removeEventListener("load", refresh);
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, [pathname]);

  return (
    <div className="kp-scroll-progress" aria-hidden>
      <span ref={progressRef} className="kp-scroll-progress__bar" />
    </div>
  );
}

export function ScrollExperience() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return (
    <>
      <PublicSmoothScroll />
      <LayeredSections />
      <ScrollScene />
    </>
  );
}
