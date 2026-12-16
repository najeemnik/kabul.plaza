"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  ChevronDown,
  FileCheck2,
  Home,
  Languages,
  MapPin,
  Menu,
  MoreHorizontal,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI, type LandTab } from "@/lib/ui-context";
import { telHref, useSiteContact } from "@/lib/site-content";
import type { Lang, ProjectStatus } from "@/data/projects";
import { Button, Monogram, buttonClasses, cn } from "./ui";
import { ThemeToggle } from "./theme-toggle";
import { HeaderClockWeather } from "./header-clock-weather";

const statusDot: Record<ProjectStatus, string> = {
  active: "bg-[#10B981]",
  pre_sale: "bg-[#F59E0B]",
  coming_soon: "bg-[#0EA5E9]",
  completed: "bg-[#64748B]",
};

// The next-language control intentionally follows one predictable journey:
// English → فارسی/Dari → پښتو → English.
const LANGUAGE_CYCLE: Lang[] = ["en", "fa", "ps"];
const NEXT_LANGUAGE_LABEL: Record<Lang, string> = {
  en: "English",
  fa: "فارسی",
  ps: "پښتو",
};

type MenuItem = {
  label: string;
  action: () => void;
  status?: ProjectStatus;
};

export function Header() {
  const { t, lang, languages, setLang } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const { projectList, scrollTo, selectProject, openResource, openLand } = useUI();
  const contact = useSiteContact();
  const phone = contact.phone || t("topbar.phone");
  const address = contact.address || t("topbar.address");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenMenu(null);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Escape dismisses the dialog like the explicit close controls and returns
  // keyboard focus to the button that opened it.
  useEffect(() => {
    if (!mobileOpen) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileOpen(false);
      window.requestAnimationFrame(() => {
        menuButtonRef.current?.focus({ preventScroll: true });
      });
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [mobileOpen]);

  // Keep keyboard focus inside the mobile dialog and put it on the close
  // control when the drawer finishes opening.
  useEffect(() => {
    if (!mobileOpen) return;
    const frame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus({ preventScroll: true });
    });
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((node) => node.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", trapFocus);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", trapFocus);
    };
  }, [mobileOpen]);

  const closeAll = () => {
    setOpenMenu(null);
    setMobileOpen(false);
  };

  const closeMobile = (returnFocus = false) => {
    setMobileOpen(false);
    if (returnFocus) {
      window.requestAnimationFrame(() => {
        menuButtonRef.current?.focus({ preventScroll: true });
      });
    }
  };

  const go = (id: string) => {
    closeAll();
    scrollTo(id);
  };

  const goPage = (path: "/" | "/about", section?: string) => {
    closeAll();
    if (pathname === path) {
      scrollTo(section ?? (path === "/" ? "hero" : "main"));
      return;
    }
    router.push(section ? `${path}?section=${encodeURIComponent(section)}` : path);
  };

  const home = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    closeAll();
    if (pathname === "/") {
      event.preventDefault();
      scrollTo("hero");
    }
    // On another route the Link's own navigation handles the trip. Letting
    // Next follow the href avoids two competing router transitions.
  };

  const availableLanguages = LANGUAGE_CYCLE.filter((code) =>
    languages.some((item) => item.code === code),
  );
  const languageIndex = availableLanguages.indexOf(lang);
  const nextLanguage =
    availableLanguages.length > 1
      ? availableLanguages[
          (Math.max(0, languageIndex) + 1) % availableLanguages.length
        ]
      : null;
  const nextLanguageLabel = nextLanguage
    ? NEXT_LANGUAGE_LABEL[nextLanguage]
    : NEXT_LANGUAGE_LABEL[lang];

  const cycleLanguage = () => {
    if (nextLanguage) setLang(nextLanguage);
  };

  const menus: { id: string; label: string; items: MenuItem[] }[] = [
    {
      id: "about",
      label: t("nav.about"),
      items: [
        {
          label: t("nav.ourStory"),
          action: () => goPage("/about", "company-top"),
        },
        {
          label: t("nav.meetBuilders"),
          action: () => goPage("/about", "story"),
        },
        {
          label: t("nav.values"),
          action: () => goPage("/about", "values"),
        },
        {
          label: t("nav.engineering"),
          action: () => go("engineering"),
        },
      ],
    },
    {
      id: "communities",
      label: t("nav.communities"),
      items: [
        { label: t("nav.areaMap"), action: () => go("communities") },
        ...projectList.map((project) => ({
          label: `${project.serial} · ${project.name[lang]}`,
          status: project.status,
          action: () => {
            closeAll();
            selectProject(project.id, true);
          },
        })),
      ],
    },
    {
      id: "resources",
      label: t("nav.resources"),
      items: [
        {
          label: t("nav.realtor"),
          action: () => {
            closeAll();
            openResource("realtor");
          },
        },
        {
          label: t("nav.homeowner"),
          action: () => {
            closeAll();
            openResource("warranty");
          },
        },
      ],
    },
  ];

  const landItems: { label: string; tab: LandTab }[] = [
    { label: t("nav.weBuy"), tab: "buy" },
    { label: t("nav.weBuild"), tab: "build" },
  ];

  const moreItems: MenuItem[] = [
    { label: t("nav.gallery"), action: () => go("gallery") },
    { label: t("nav.engineering"), action: () => go("engineering") },
    {
      label: t("nav.contact"),
      action: () => {
        closeAll();
        openResource("contact");
      },
    },
  ];

  const brandName = lang === "en" ? "Kabul Plaza" : "کابل پلازا";

  return (
    <>
      <a href="#main" className="skip-link">
        {t("common.skipToContent")}
      </a>
      <header className="kp-glass sticky top-0 z-50 border-b border-white/35 shadow-[0_16px_48px_-34px_rgba(23,28,53,0.62)]">
        <div className="kp-header-utility border-b border-white/25">
          <div className="kp-container flex h-9 items-center justify-between gap-3 text-[10px]">
            <p className="flex min-w-0 items-center gap-1.5 font-semibold text-ink-secondary">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-sage-brand" aria-hidden />
              <span className="truncate">{t("weather.location")}</span>
            </p>
            <p className="hidden text-[10px] font-medium text-ink-muted xl:block">
              {t("topbar.hours")}
            </p>
            <HeaderClockWeather />
          </div>
        </div>
        <div className="kp-container" ref={navRef}>
          <div className="flex h-[74px] items-center justify-between gap-3">
            <Link
              href="/?section=hero"
              onClick={home}
              className="group flex min-w-0 items-center gap-3 rounded-2xl text-start focus-visible:outline-offset-4"
            >
              <Monogram className="h-12 w-12 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:scale-[1.035]" />
              <span className="hidden min-w-0 min-[380px]:block">
                <span className="block truncate font-display text-lg leading-tight text-slate-brand">
                  {brandName}
                </span>
                <span className="block truncate text-[9px] font-semibold tracking-[0.22em] text-ink-muted">
                  {t("footer.slogan")}
                </span>
              </span>
              <span className="sr-only">{t("nav.home")}</span>
            </Link>

            <nav
              className="kp-liquid-nav kp-liquid-glass hidden items-center gap-0.5 lg:flex"
              aria-label="Primary"
            >
              {menus.map((menu) => (
                <div key={menu.id} className="relative">
                  <button
                    type="button"
                    aria-expanded={openMenu === menu.id}
                    aria-haspopup="true"
                    aria-controls={`kp-menu-${menu.id}`}
                    onClick={() =>
                      setOpenMenu((current) => (current === menu.id ? null : menu.id))
                    }
                    data-active={openMenu === menu.id}
                    className="kp-liquid-nav__item inline-flex items-center gap-1 rounded-full px-3 py-2 text-[12px] font-semibold xl:px-3.5 xl:text-[13px]"
                  >
                    {menu.label}
                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 transition-transform duration-700",
                        openMenu === menu.id && "rotate-180",
                      )}
                      aria-hidden
                    />
                  </button>
                  {openMenu === menu.id ? (
                    <div
                      id={`kp-menu-${menu.id}`}
                      className="kp-dropdown kp-liquid-glass absolute start-0 top-[calc(100%+12px)] z-50 w-72 rounded-[1.35rem] p-2"
                    >
                      {menu.items.map((item, index) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={item.action}
                          style={{ "--kp-i": index } as React.CSSProperties}
                          className="kp-dropdown-item flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-start text-[13px] font-medium text-ink-secondary transition-colors hover:bg-sage-surface hover:text-slate-brand"
                        >
                          {item.status ? (
                            <span
                              className={cn(
                                "h-2 w-2 shrink-0 rounded-full",
                                statusDot[item.status],
                              )}
                              aria-hidden
                            />
                          ) : null}
                          <span className="min-w-0 flex-1">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}

              <div className="relative">
                <button
                  type="button"
                  aria-expanded={openMenu === "land"}
                  aria-haspopup="true"
                  aria-controls="kp-menu-land"
                  onClick={() =>
                    setOpenMenu((current) => (current === "land" ? null : "land"))
                  }
                  data-active={openMenu === "land"}
                  className="kp-liquid-nav__item kp-liquid-nav__item--land inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-bold xl:px-4 xl:text-[13px]"
                >
                  {t("nav.land")}
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-700",
                      openMenu === "land" && "rotate-180",
                    )}
                    aria-hidden
                  />
                </button>
                {openMenu === "land" ? (
                  <div
                    id="kp-menu-land"
                    className="kp-dropdown kp-liquid-glass absolute start-0 top-[calc(100%+12px)] z-50 w-80 rounded-[1.35rem] p-2"
                  >
                    {landItems.map((item, index) => (
                      <button
                        key={item.tab}
                        type="button"
                        onClick={() => {
                          closeAll();
                          openLand(item.tab);
                        }}
                        style={{ "--kp-i": index } as React.CSSProperties}
                        className="kp-dropdown-item flex w-full items-start gap-3 rounded-xl px-3.5 py-3 text-start transition-colors hover:bg-sage-surface"
                      >
                        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sage-tint text-sage-brand">
                          <FileCheck2 className="h-4 w-4" aria-hidden />
                        </span>
                        <span className="text-[13px] font-semibold leading-6 text-slate-brand">
                          {item.label}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="relative">
                <button
                  type="button"
                  aria-label={t("nav.more")}
                  title={t("nav.more")}
                  aria-expanded={openMenu === "more"}
                  aria-haspopup="true"
                  aria-controls="kp-menu-more"
                  onClick={() =>
                    setOpenMenu((current) => (current === "more" ? null : "more"))
                  }
                  data-active={openMenu === "more"}
                  className="kp-liquid-nav__item kp-liquid-nav__item--icon inline-flex h-9 w-9 items-center justify-center rounded-full"
                >
                  <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden />
                </button>
                {openMenu === "more" ? (
                  <div
                    id="kp-menu-more"
                    className="kp-dropdown kp-liquid-glass absolute end-0 top-[calc(100%+12px)] z-50 w-64 rounded-[1.35rem] p-2"
                  >
                    {moreItems.map((item, index) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.action}
                        style={{ "--kp-i": index } as React.CSSProperties}
                        className="kp-dropdown-item flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-start text-[13px] font-medium text-ink-secondary transition-colors hover:bg-sage-surface hover:text-slate-brand"
                      >
                        <span className="min-w-0 flex-1">{item.label}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </nav>

            <div className="kp-liquid-actions kp-liquid-glass flex shrink-0 items-center gap-1 p-1 sm:gap-1.5">
              <ThemeToggle />
              <span className="hidden md:inline-flex">
                <Button
                  size="sm"
                  arrow
                  className="kp-liquid-contact"
                  onClick={() => {
                    closeAll();
                    openResource("contact");
                  }}
                >
                  {t("nav.contact")}
                </Button>
              </span>
              <button
                type="button"
                onClick={cycleLanguage}
                disabled={!nextLanguage}
                className="kp-language-control group"
                aria-label={`${t("nav.language")}: ${nextLanguageLabel}`}
                title={`${t("nav.language")}: ${nextLanguageLabel}`}
              >
                <span className="kp-language-control__mark" aria-hidden>
                  <Languages strokeWidth={1.45} />
                </span>
                <span className="kp-language-control__label">
                  {nextLanguageLabel}
                </span>
              </button>
              <button
                ref={menuButtonRef}
                type="button"
                className="kp-liquid-icon-button inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-brand active:scale-95 lg:hidden"
                aria-label={mobileOpen ? t("nav.close") : t("nav.menu")}
                aria-expanded={mobileOpen}
                aria-controls="kp-mobile-menu"
                onClick={() => setMobileOpen((open) => !open)}
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-[60] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t("nav.menu")}
        >
          <button
            type="button"
            aria-label={t("nav.close")}
            className="kp-drawer-backdrop absolute inset-0 bg-slate-brand/40 backdrop-blur-md"
            onClick={() => closeMobile(true)}
          />
          <div
            id="kp-mobile-menu"
            ref={drawerRef}
            className="kp-drawer absolute inset-y-0 end-0 flex w-[min(90vw,400px)] flex-col overflow-y-auto overscroll-contain border-s border-divider bg-canvas shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-divider bg-card/60 px-5 py-4 backdrop-blur-xl">
              <Link
                href="/?section=hero"
                onClick={home}
                className="group flex items-center gap-3 rounded-xl"
              >
                <Monogram className="h-11 w-11 transition-transform duration-700 group-hover:scale-105" />
                <span className="font-display text-base text-slate-brand">
                  {brandName}
                </span>
                <span className="sr-only">{t("nav.home")}</span>
              </Link>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label={t("nav.close")}
                onClick={() => closeMobile(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-card-border bg-card text-slate-brand transition-all duration-700 hover:rotate-90 hover:border-sage-brand hover:text-sage-brand"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 px-5 py-6">
              <div
                className="kp-drawer-item"
                style={{ "--kp-i": 0 } as React.CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => go("hero")}
                  className="flex w-full items-center gap-3 rounded-2xl border border-card-border bg-card px-4 py-3.5 text-start text-sm font-bold text-slate-brand transition-colors hover:border-sage-brand hover:bg-sage-surface"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sage-tint text-sage-brand">
                    <Home className="h-4 w-4" aria-hidden />
                  </span>
                  {t("nav.home")}
                </button>
              </div>

              <div
                className="kp-drawer-item flex items-center justify-between rounded-2xl border border-card-border bg-card px-4 py-3"
                style={{ "--kp-i": 1 } as React.CSSProperties}
              >
                <span className="text-xs font-semibold text-ink-secondary">
                  {t("nav.theme")}
                </span>
                <ThemeToggle />
              </div>

              {menus.map((menu, menuIndex) => (
                <div
                  key={menu.id}
                  className="kp-drawer-item"
                  style={{ "--kp-i": menuIndex + 2 } as React.CSSProperties}
                >
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-muted">
                    {menu.label}
                  </p>
                  <div className="space-y-1">
                    {menu.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.action}
                        className="flex w-full items-center gap-2.5 rounded-xl border border-transparent px-3 py-3 text-start text-sm font-medium text-ink-secondary transition-all duration-500 hover:border-card-border hover:bg-card hover:text-slate-brand"
                      >
                        {item.status ? (
                          <span
                            className={cn(
                              "h-2 w-2 shrink-0 rounded-full",
                              statusDot[item.status],
                            )}
                            aria-hidden
                          />
                        ) : null}
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div
                className="kp-drawer-item"
                style={{ "--kp-i": menus.length + 2 } as React.CSSProperties}
              >
                <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-muted">
                  {t("nav.land")}
                </p>
                <div className="space-y-2">
                  {landItems.map((item) => (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => {
                        closeAll();
                        openLand(item.tab);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-sage-border bg-sage-tint px-4 py-3.5 text-start text-sm font-bold text-sage-dark transition-all duration-500 hover:-translate-y-0.5 hover:border-sage-brand"
                    >
                      <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="kp-drawer-item"
                style={{ "--kp-i": menus.length + 3 } as React.CSSProperties}
              >
                <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-muted">
                  {t("nav.more")}
                </p>
                <div className="space-y-1">
                  {moreItems.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.action}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-transparent px-3 py-3 text-start text-sm font-medium text-ink-secondary transition-all duration-500 hover:border-card-border hover:bg-card hover:text-slate-brand"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-divider bg-card/50 p-5">
              <button
                type="button"
                className={buttonClasses("primary", "lg", "w-full")}
                onClick={() => {
                  closeAll();
                  openResource("contact");
                }}
              >
                {t("nav.contact")}
              </button>
              <a
                href={telHref(phone)}
                className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-sage-brand"
                dir="ltr"
              >
                <Phone className="h-4 w-4" aria-hidden />
                {phone}
              </a>
              <p className="mt-2 text-center text-[11px] text-ink-muted">
                {t("topbar.hours")}
              </p>
              <div className="mt-4 space-y-2 border-t border-divider pt-4">
                <p className="flex items-start gap-2 text-[11px] leading-5 text-ink-muted">
                  <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage-brand" aria-hidden />
                  {address}
                </p>
                <p className="flex items-center gap-2 text-[11px] font-semibold text-sage-brand">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {t("topbar.trust")}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export { statusDot };