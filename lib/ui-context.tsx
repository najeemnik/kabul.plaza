"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { projects as fallbackProjects, type Project } from "@/data/projects";

export type ResourceTab = "warranty" | "realtor" | "contact";
export type LandTab = "buy" | "build";
type TransitionPhase = "idle" | "cover" | "reveal";

interface UIContextValue {
  projectList: Project[];
  selectedProject: Project | null;
  selectProject: (id: string, scrollToFloors?: boolean) => void;
  resourceTab: ResourceTab;
  setResourceTab: (tab: ResourceTab) => void;
  landTab: LandTab;
  setLandTab: (tab: LandTab) => void;
  openResource: (tab: ResourceTab) => void;
  openLand: (tab: LandTab) => void;
  scrollTo: (id: string) => void;
}

const UIContext = createContext<UIContextValue | null>(null);

const SECTION_ROUTES: Record<string, "/" | "/about"> = {
  hero: "/",
  about: "/",
  engineering: "/",
  communities: "/",
  "residence-selector": "/",
  land: "/",
  gallery: "/",
  resources: "/",
  "company-top": "/about",
  story: "/about",
  services: "/about",
  values: "/about",
  vision: "/about",
};

const COVER_MS = 480;
const REVEAL_MS = 1150;
const ARRIVAL_MS = 1600;

// Next's Cache Components can keep a previous route mounted in a hidden
// Activity boundary. Querying by id alone can therefore return an invisible
// copy of a homepage section. Always resolve destinations from the visible
// route so a menu never animates a stale, hidden page.
function findVisibleElement(id: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(`[id="${id}"]`);
  for (const candidate of candidates) {
    if (candidate.getClientRects().length > 0) return candidate;
  }
  return null;
}

function findVisibleHeader(): HTMLElement | null {
  const headers = document.querySelectorAll<HTMLElement>("header");
  for (const header of headers) {
    if (header.getClientRects().length > 0) return header;
  }
  return null;
}

export function UIProvider({
  children,
  initialProjects,
}: {
  children: ReactNode;
  initialProjects?: Project[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? "";
  const projectList = initialProjects ?? fallbackProjects;
  const [selectedProjectId, setSelectedProjectId] = useState(
    projectList[0]?.id ?? "",
  );
  const [resourceTab, setResourceTab] = useState<ResourceTab>("warranty");
  const [landTab, setLandTab] = useState<LandTab>("buy");
  const [transitionPhase, setTransitionPhase] =
    useState<TransitionPhase>("idle");
  const transitionTimers = useRef<number[]>([]);
  const providerMarker = useRef<HTMLSpanElement>(null);

  const clearTransitionTimers = useCallback(() => {
    for (const timer of transitionTimers.current) window.clearTimeout(timer);
    transitionTimers.current = [];
  }, []);

  useEffect(() => clearTransitionTimers, [clearTransitionTimers]);

  const reveal = useCallback((element: HTMLElement) => {
    if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
    element.classList.remove("kp-section-arrival");
    // Restart the arrival animation even when the same section is selected twice.
    void element.offsetWidth;
    element.classList.add("kp-section-arrival");
    try {
      element.focus({ preventScroll: true });
    } catch {
      element.focus();
    }
    window.setTimeout(() => element.classList.remove("kp-section-arrival"), ARRIVAL_MS);
  }, []);

  const jumpTo = useCallback(
    (element: HTMLElement, animate: boolean) => {
      const header = findVisibleHeader();
      const headerOffset = header
        ? Math.ceil(header.getBoundingClientRect().height + 18)
        : 94;
      // A stacked section can be pinned far away from its normal position.
      // Resolve its original flow position before calculating a menu jump,
      // otherwise navigating back to an earlier section lands in the wrong place.
      const stacked = element.closest<HTMLElement>(".kp-stack-section");
      let targetTop = element.getBoundingClientRect().top + window.scrollY;
      if (stacked && getComputedStyle(stacked).position === "sticky" && stacked.parentElement) {
        const main = stacked.parentElement;
        let flowTop = main.getBoundingClientRect().top + window.scrollY;
        for (const sibling of Array.from(main.children)) {
          if (sibling === stacked) break;
          if (sibling instanceof HTMLElement) flowTop += sibling.getBoundingClientRect().height;
        }
        targetTop = flowTop + element.getBoundingClientRect().top - stacked.getBoundingClientRect().top;
      }
      const top = element.id === "hero" || element.id === "main"
        ? 0 : Math.max(0, targetTop - headerOffset);

      // A section change is a destination reveal, not a tour through every
      // section in between. Override the document's smooth-scroll CSS for this
      // one jump, then restore it on the next frame.
      const root = document.documentElement;
      const previous = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      const instantEvent = new CustomEvent<{ top: number }>("kp:instant-scroll", {
        detail: { top },
        cancelable: true,
      });
      // The smooth-scroll layer handles this synchronously when available.
      // Without it the same destination is reached through native scrolling.
      if (window.dispatchEvent(instantEvent)) {
        window.scrollTo({ top, left: 0, behavior: "auto" });
      }
      window.requestAnimationFrame(() => {
        root.style.scrollBehavior = previous;
      });

      if (animate) {
        reveal(element);
      } else {
        if (!element.hasAttribute("tabindex")) {
          element.setAttribute("tabindex", "-1");
        }
        try {
          element.focus({ preventScroll: true });
        } catch {
          element.focus();
        }
      }
    },
    [reveal],
  );

  const scrollTo = useCallback(
    (id: string) => {
      const element = findVisibleElement(id);
      if (!element) {
        const targetRoute = SECTION_ROUTES[id];
        if (targetRoute && pathname !== targetRoute) {
          router.push(`${targetRoute}?section=${encodeURIComponent(id)}`);
          return;
        }
        // Never leave a menu action without a response. If a locale-specific
        // or CMS-driven section is absent, reveal the page's main landmark.
        const fallback =
          findVisibleElement("main") ?? findVisibleElement("hero");
        if (fallback && fallback.id !== id) {
          clearTransitionTimers();
          setTransitionPhase("cover");
          transitionTimers.current.push(
            window.setTimeout(() => {
              jumpTo(fallback, true);
              setTransitionPhase("reveal");
              transitionTimers.current.push(
                window.setTimeout(() => setTransitionPhase("idle"), REVEAL_MS),
              );
            }, COVER_MS),
          );
        }
        return;
      }

      clearTransitionTimers();

      // Keep the address aligned with the section the visitor is actually
      // seeing. This replaces (never pushes) history, so menu exploration does
      // not trap people in a long Back-button chain.
      const targetRoute = SECTION_ROUTES[id];
      if (targetRoute && targetRoute === pathname) {
        const cleanUrl =
          id === "hero" || id === "main"
            ? targetRoute
            : `${targetRoute}#${id}`;
        window.history.replaceState(window.history.state, "", cleanUrl);
      }

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setTransitionPhase("idle");
        jumpTo(element, false);
        return;
      }

      // Cover the old position, move in one imperceptible jump, then reveal
      // the requested section with a soft upward arrival.
      setTransitionPhase("cover");
      transitionTimers.current.push(
        window.setTimeout(() => {
          jumpTo(element, true);
          setTransitionPhase("reveal");
          transitionTimers.current.push(
            window.setTimeout(() => setTransitionPhase("idle"), REVEAL_MS),
          );
        }, COVER_MS),
      );
    },
    [clearTransitionTimers, jumpTo, pathname, router],
  );

  const selectProject = useCallback(
    (id: string, scrollToFloors = false) => {
      setSelectedProjectId(id);
      if (scrollToFloors) {
        if (!findVisibleElement("residence-selector")) {
          router.push(`/?project=${encodeURIComponent(id)}`);
          return;
        }
        window.setTimeout(() => scrollTo("residence-selector"), 60);
      }
    },
    [router, scrollTo],
  );

  const openResource = useCallback(
    (tab: ResourceTab) => {
      if (!findVisibleElement("resources")) {
        router.push(`/?open=${encodeURIComponent(tab)}`);
        return;
      }
      setResourceTab(tab);
      window.setTimeout(() => scrollTo("resources"), 60);
    },
    [router, scrollTo],
  );

  const openLand = useCallback(
    (tab: LandTab) => {
      if (!findVisibleElement("land")) {
        router.push(`/?open=${encodeURIComponent(tab)}`);
        return;
      }
      setLandTab(tab);
      window.setTimeout(() => scrollTo("land"), 60);
    },
    [router, scrollTo],
  );

  // Menu links can cross between the homepage and the company profile. The
  // destination page consumes the query once, performs the same instant jump,
  // and replaces the URL with a clean, shareable section hash.
  useEffect(() => {
    if (!searchKey) return;
    // Hidden Activity trees retain their providers. Only the visible route
    // may consume a deep-link query and rewrite the address.
    if (providerMarker.current && providerMarker.current.getClientRects().length === 0) {
      return;
    }
    const params = new URLSearchParams(searchKey);
    const open = params.get("open");
    const project = params.get("project");
    const section = params.get("section");
    let cleanUrlTimer: number | undefined;

    const frame = window.requestAnimationFrame(() => {
      let target: string | null = null;
      if (project && projectList.some((item) => item.id === project)) {
        setSelectedProjectId(project);
        target = "residence-selector";
      } else if (open === "warranty" || open === "realtor" || open === "contact") {
        setResourceTab(open);
        target = "resources";
      } else if (open === "buy" || open === "build") {
        setLandTab(open);
        target = "land";
      } else if (section && /^[a-z][a-z0-9-]*$/.test(section)) {
        target = section;
      }

      if (!target) return;
      const destination = target;
      transitionTimers.current.push(
        window.setTimeout(() => scrollTo(destination), 120),
      );
      cleanUrlTimer = window.setTimeout(() => {
        const clean = `${pathname}${
          destination === "hero" ? "" : `#${destination}`
        }`;
        window.history.replaceState(window.history.state, "", clean);
      }, 1700);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (cleanUrlTimer !== undefined) window.clearTimeout(cleanUrlTimer);
    };
  }, [pathname, projectList, scrollTo, searchKey]);

  const value = useMemo<UIContextValue>(
    () => ({
      projectList,
      selectedProject:
        projectList.find((project) => project.id === selectedProjectId) ??
        projectList[0] ??
        null,
      selectProject,
      resourceTab,
      setResourceTab,
      landTab,
      setLandTab,
      openResource,
      openLand,
      scrollTo,
    }),
    [
      projectList,
      selectedProjectId,
      selectProject,
      resourceTab,
      landTab,
      openResource,
      openLand,
      scrollTo,
    ],
  );

  return (
    <UIContext.Provider value={value}>
      <span
        ref={providerMarker}
        aria-hidden
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          clipPath: "inset(50%)",
          pointerEvents: "none",
        }}
      />
      {children}
      <div
        className={cnTransition(transitionPhase)}
        aria-hidden
      />
    </UIContext.Provider>
  );
}

function cnTransition(phase: TransitionPhase) {
  return `kp-page-transition${
    phase === "cover"
      ? " is-cover"
      : phase === "reveal"
        ? " is-reveal"
        : ""
  }`;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used within UIProvider");
  return ctx;
}