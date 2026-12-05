"use client";

import Link from "next/link";
import { CompareLink } from "./compare-control";
import { visitCopy } from "@/lib/visits/copy";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  ChevronDown,
  FileCheck2,
  Menu,
  Phone,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI, type LandTab } from "@/lib/ui-context";
import { telHref, useSiteContact } from "@/lib/site-content";
import type { ProjectStatus } from "@/data/projects";
import { Button, Monogram, buttonClasses, cn } from "./ui";

const statusDot: Record<ProjectStatus, string> = {
  active: "bg-[#10B981]",
  pre_sale: "bg-[#F59E0B]",
  coming_soon: "bg-[#0EA5E9]",
  completed: "bg-[#64748B]",
};

export function Header() {
  const { t, lang, languages, setLang } = useI18n();
  const { projectList, scrollTo, selectProject, openResource, openLand } = useUI();
  const contact = useSiteContact();
  const phone = contact.phone || t("topbar.phone");
  const address = contact.address || t("topbar.address");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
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

  const closeAll = () => {
    setOpenMenu(null);
    setMobileOpen(false);
  };

  const go = (id: string) => {
    closeAll();
    scrollTo(id);
  };

  const menus = [
    {
      id: "about",
      label: t("nav.about"),
      items: [
        { label: t("nav.meetBuilders"), action: () => go("about") },
        { label: t("nav.engineering"), action: () => go("engineering") },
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

  return (
    <>
      <a href="#main" className="skip-link">
        {t("common.skipToContent")}
      </a>
      <div className="bg-topbar text-[11px] text-ink-secondary md:text-xs">
        <div className="kp-container flex h-10 items-center justify-between gap-4">
          <p className="hidden min-w-0 items-center gap-2 truncate lg:flex">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-sage-brand" aria-hidden />
            <span className="truncate">{address}</span>
          </p>
          <div className="flex items-center gap-2 lg:hidden">
            <Monogram className="h-7 w-7 rounded-lg" />
            <span className="font-semibold text-slate-brand">
              {lang === "en" ? "Kabul Plaza" : "کابل پلازا"}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-4">
            <a
              href={telHref(phone)}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-brand transition-colors hover:text-sage-brand"
              dir="ltr"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden />
              {phone}
            </a>
            <div
              className="hidden items-center rounded-full border border-card-border bg-white p-0.5 sm:flex"
              role="group"
              aria-label={t("nav.language")}
            >
              {languages.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLang(item.code)}
                  aria-pressed={lang === item.code}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors",
                    lang === item.code
                      ? "bg-slate-brand text-white"
                      : "text-ink-muted hover:text-slate-brand",
                  )}
                >
                  {item.code === "en" ? "EN" : item.code === "fa" ? "فارسی" : "پښتو"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <header className="kp-glass sticky top-0 z-50 border-b border-divider">
        <div className="kp-container" ref={navRef}>
          <div className="flex h-[76px] items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => go("hero")}
              className="flex min-w-0 items-center gap-3 text-start"
            >
              <Monogram />
              <span className="min-w-0">
                <span className="block truncate font-display text-lg leading-tight text-slate-brand">
                  {lang === "en" ? "Kabul Plaza" : "کابل پلازا"}
                </span>
                <span className="block truncate text-[9px] font-semibold tracking-[0.22em] text-ink-muted">
                  {t("footer.slogan")}
                </span>
              </span>
            </button>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
              {menus.map((menu) => (
                <div key={menu.id} className="relative">
                  <button
                    type="button"
                    aria-expanded={openMenu === menu.id}
                    aria-haspopup="true"
                    onClick={() =>
                      setOpenMenu((current) => (current === menu.id ? null : menu.id))
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors",
                      openMenu === menu.id
                        ? "bg-sage-tint text-sage-dark"
                        : "text-ink-secondary hover:bg-limestone hover:text-slate-brand",
                    )}
                  >
                    {menu.label}
                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 transition-transform duration-200",
                        openMenu === menu.id && "rotate-180",
                      )}
                      aria-hidden
                    />
                  </button>
                  {openMenu === menu.id ? (
                    <div className="kp-dropdown absolute start-0 top-[calc(100%+10px)] z-50 w-72 rounded-2xl border border-card-border bg-white p-2 shadow-[0_24px_60px_-24px_rgba(30,41,59,0.28)]">
                      {menu.items.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={item.action}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-start text-[13px] font-medium text-ink-secondary transition-colors hover:bg-sage-surface hover:text-slate-brand"
                        >
                          {"status" in item && item.status ? (
                            <span
                              className={cn(
                                "h-2 w-2 shrink-0 rounded-full",
                                statusDot[item.status as ProjectStatus],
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
                  onClick={() =>
                    setOpenMenu((current) => (current === "land" ? null : "land"))
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[13px] font-bold transition-all",
                    openMenu === "land"
                      ? "border-sage-brand bg-sage-brand text-white"
                      : "border-sage-border bg-sage-tint text-sage-dark hover:-translate-y-0.5 hover:border-sage-brand",
                  )}
                >
                  {t("nav.land")}
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-200",
                      openMenu === "land" && "rotate-180",
                    )}
                    aria-hidden
                  />
                </button>
                {openMenu === "land" ? (
                  <div className="kp-dropdown absolute start-0 top-[calc(100%+10px)] z-50 w-80 rounded-2xl border border-card-border bg-white p-2 shadow-[0_24px_60px_-24px_rgba(30,41,59,0.28)]">
                    {landItems.map((item) => (
                      <button
                        key={item.tab}
                        type="button"
                        onClick={() => {
                          closeAll();
                          openLand(item.tab);
                        }}
                        className="flex w-full items-start gap-3 rounded-xl px-3.5 py-3 text-start transition-colors hover:bg-sage-surface"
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
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <CompareLink className="hidden rounded-full border border-sage-brand px-3 py-2 text-xs font-bold text-sage-brand md:inline-flex" />
              <Link href={`/visit?lang=${lang}`} className="hidden rounded-full border border-sage-brand px-4 py-2 text-xs font-bold text-sage-brand md:inline-flex">{visitCopy[lang].title}</Link>
              <Button
                size="sm"
                className="hidden sm:inline-flex"
                arrow
                onClick={() => {
                  closeAll();
                  openResource("contact");
                }}
              >
                {t("nav.contact")}
              </Button>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-card-border bg-white text-slate-brand lg:hidden"
                aria-label={mobileOpen ? t("nav.close") : t("nav.menu")}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((open) => !open)}
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={t("nav.close")}
            className="absolute inset-0 bg-slate-brand/30 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div
            className={cn(
              "kp-drawer absolute inset-y-0 end-0 flex w-[min(88vw,380px)] flex-col overflow-y-auto bg-canvas shadow-2xl",
            )}
          >
            <div className="flex items-center justify-between border-b border-divider px-5 py-4">
              <div className="flex items-center gap-3">
                <Monogram className="h-10 w-10 text-base" />
                <span className="font-display text-base text-slate-brand">
                  {lang === "en" ? "Kabul Plaza" : "کابل پلازا"}
                </span>
              </div>
              <button
                type="button"
                aria-label={t("nav.close")}
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-card-border bg-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 px-5 py-6">
              <CompareLink className="block rounded-xl border border-sage-brand p-3 text-sm font-bold text-sage-brand" />
              <Link href={`/visit?lang=${lang}`} onClick={closeAll} className="block rounded-xl border border-sage-brand p-3 text-sm font-bold text-sage-brand">{visitCopy[lang].title}</Link>
              <div className="flex items-center gap-2 rounded-full border border-card-border bg-white p-1 sm:hidden">
                {languages.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLang(item.code)}
                    aria-pressed={lang === item.code}
                    className={cn(
                      "flex-1 rounded-full px-2 py-2 text-xs font-bold transition-colors",
                      lang === item.code
                        ? "bg-slate-brand text-white"
                        : "text-ink-muted",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {menus.map((menu) => (
                <div key={menu.id}>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-muted">
                    {menu.label}
                  </p>
                  <div className="space-y-1">
                    {menu.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.action}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-start text-sm font-medium text-ink-secondary transition-colors hover:bg-white hover:text-slate-brand"
                      >
                        {"status" in item && item.status ? (
                          <span
                            className={cn(
                              "h-2 w-2 shrink-0 rounded-full",
                              statusDot[item.status as ProjectStatus],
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

              <div>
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
                      className="flex w-full items-center gap-3 rounded-2xl border border-sage-border bg-sage-tint px-4 py-3.5 text-start text-sm font-bold text-sage-dark"
                    >
                      <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-divider p-5">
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
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export { statusDot };