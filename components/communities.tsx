"use client";

import { SectionBackground } from "./section-background";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  Building,
  FileCheck2,
  Layers,
  MapPin,
  Search,
  Sun,
} from "lucide-react";
import { type Project, type ProjectStatus } from "@/data/projects";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { useSiteContact, useSiteContent } from "@/lib/site-content";
import { Pill, Reveal, SectionHeading, StatusBadge, buttonClasses, cn } from "./ui";

type Filter = "all" | ProjectStatus;

function statusLabel(status: ProjectStatus, t: (key: TranslationKey) => string) {
  const map: Record<ProjectStatus, TranslationKey> = {
    active: "communities.statusActive",
    pre_sale: "communities.statusPreSale",
    coming_soon: "communities.statusComing",
    completed: "communities.statusCompleted",
  };
  return t(map[status]);
}

function MiniSlideshow({ project }: { project: Project }) {
  const { t } = useI18n();
  const { settings } = useSiteContent();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const projectDuration = Math.round(
    (settings.slideshow?.projectSeconds ?? 4.2) * 1000,
  );

  useEffect(() => {
    if (paused || project.gallery.length < 2) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % project.gallery.length),
      projectDuration,
    );
    return () => window.clearInterval(timer);
  }, [paused, project.gallery.length, projectDuration]);

  return (
    <div
      className="relative aspect-[16/10] overflow-hidden bg-limestone"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {project.gallery.map((src, imageIndex) => (
        <div
          key={src}
          className={cn(
            "absolute inset-0 kp-soft-crossfade",
            imageIndex === index ? "opacity-100" : "opacity-0",
          )}
          aria-hidden={imageIndex !== index}
        >
          <Image
            src={src}
            alt={`${project.name.en} — ${imageIndex + 1}`}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
      ))}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3.5">
        <span className="nums-latin rounded-full border border-white/60 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-brand backdrop-blur">
          {project.serial}
        </span>
        <StatusBadge
          status={project.status}
          label={statusLabel(project.status, t)}
          className="border border-white/50 shadow-sm"
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-slate-brand/55 to-transparent p-3.5 pt-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-sage-dark backdrop-blur">
          <FileCheck2 className="h-3 w-3" aria-hidden />
          {t("communities.deed")}
        </span>
        <div className="flex items-center gap-1.5">
          {project.gallery.map((src, dotIndex) => (
            <button
              key={src}
              type="button"
              aria-label={`${t("hero.slide")} ${dotIndex + 1}`}
              onClick={() => setIndex(dotIndex)}
              className={cn(
                "h-1.5 rounded-full transition-all",
                dotIndex === index ? "w-5 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function Communities() {
  const { t, lang } = useI18n();
  const { formatMoney } = useSiteContact();
  const { projectList, selectedProject, selectProject } = useUI();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return projectList.filter((project) => {
      const statusMatch = filter === "all" || project.status === filter;
      const searchMatch =
        !normalized ||
        project.serial.toLowerCase().includes(normalized) ||
        project.name.en.toLowerCase().includes(normalized) ||
        project.name.fa.includes(query.trim()) ||
        project.name.ps.includes(query.trim());
      return statusMatch && searchMatch;
    });
  }, [filter, query, projectList]);

  const mapProject =
    filtered.find((project) => project.id === selectedProject?.id) ?? filtered[0] ?? null;

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: t("communities.filterAll") },
    { id: "active", label: t("communities.filterActive") },
    { id: "pre_sale", label: t("communities.filterPreSale") },
    { id: "coming_soon", label: t("communities.filterComing") },
    { id: "completed", label: t("communities.filterCompleted") },
  ];

  return (
    <section id="communities" className="kp-section-with-background py-20 md:py-28" aria-labelledby="communities-title">
      <SectionBackground section="communities" />
      <div className="kp-container">
        <Reveal>
          <SectionHeading
            eyebrow={t("communities.eyebrow")}
            title={t("communities.title")}
            subtitle={t("communities.subtitle")}
            titleId="communities-title"
          />
        </Reveal>

        <Reveal delay={80}>
          <div className="mt-10 flex flex-col gap-5 rounded-3xl border border-card-border bg-white p-4 md:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-muted">
                {t("communities.statusKey")}
              </p>
              <div className="flex flex-wrap gap-2">
                {filters.map((item) => (
                  <Pill
                    key={item.id}
                    active={filter === item.id}
                    onClick={() => setFilter(item.id)}
                    aria-pressed={filter === item.id}
                  >
                    {item.id !== "all" ? (
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          item.id === "active"
                            ? "bg-[#10B981]"
                            : item.id === "pre_sale"
                              ? "bg-[#F59E0B]"
                              : item.id === "completed"
                                ? "bg-[#64748B]"
                                : "bg-[#0EA5E9]",
                        )}
                        aria-hidden
                      />
                    ) : null}
                    {item.label}
                  </Pill>
                ))}
              </div>
            </div>
            <div className="relative w-full lg:max-w-xs">
              <Search
                className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("communities.searchPlaceholder")}
                aria-label={t("communities.searchLabel")}
                className="w-full rounded-full border border-card-border bg-panel py-3 pe-4 ps-11 text-sm text-ink placeholder:text-ink-muted/70 focus:border-sage-brand focus:outline-none focus:ring-2 focus:ring-sage-tint"
              />
            </div>
          </div>
        </Reveal>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-5" delay={100}>
            <div className="sticky top-28">
              <div className="overflow-hidden rounded-3xl border border-card-border bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-divider px-5 py-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-brand">
                    <MapPin className="h-4 w-4 text-sage-brand" aria-hidden />
                    {t("communities.mapTitle")}
                  </h3>
                  <span className="text-[10px] font-medium text-ink-muted">
                    {t("communities.mapHint")}
                  </span>
                </div>
                <div className="relative aspect-[4/3] w-full bg-[#F3F6F2]">
                  <svg
                    viewBox="0 0 800 600"
                    className="absolute inset-0 h-full w-full"
                    preserveAspectRatio="none"
                    aria-hidden
                  >
                    <rect width="800" height="600" fill="#F3F6F2" />
                    <path
                      d="M-20 470 C 140 420, 220 520, 380 470 S 640 400, 840 450 L 840 640 L -20 640 Z"
                      fill="#DCEBE4"
                    />
                    <path
                      d="M-30 130 C 160 90, 250 170, 420 120 S 660 80, 850 140"
                      stroke="#D8E8EE"
                      strokeWidth="34"
                      fill="none"
                      strokeLinecap="round"
                    />
                    <path
                      d="M-30 130 C 160 90, 250 170, 420 120 S 660 80, 850 140"
                      stroke="#EAF3F6"
                      strokeWidth="20"
                      fill="none"
                      strokeLinecap="round"
                    />
                    <g stroke="#FFFFFF" strokeWidth="16" strokeLinecap="round">
                      <path d="M70 520 L 720 90" />
                      <path d="M40 260 L 770 300" />
                      <path d="M250 30 L 270 570" />
                      <path d="M560 40 L 540 560" />
                    </g>
                    <g stroke="#E6E4DD" strokeWidth="2" strokeDasharray="6 10" strokeLinecap="round">
                      <path d="M70 520 L 720 90" />
                      <path d="M40 260 L 770 300" />
                      <path d="M250 30 L 270 570" />
                      <path d="M560 40 L 540 560" />
                    </g>
                    <g fill="#E4EDE6">
                      <rect x="80" y="70" width="150" height="100" rx="26" />
                      <rect x="590" y="370" width="160" height="120" rx="30" />
                      <rect x="80" y="350" width="130" height="80" rx="24" />
                    </g>
                    <g fill="#C6D8D2">
                      <circle cx="120" cy="110" r="10" />
                      <circle cx="160" cy="130" r="8" />
                      <circle cx="640" cy="420" r="10" />
                      <circle cx="690" cy="450" r="8" />
                      <circle cx="120" cy="390" r="8" />
                    </g>
                  </svg>

                  {filtered.map((project) => {
                    const active = mapProject?.id === project.id;
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => selectProject(project.id)}
                        className={cn(
                          "kp-pin absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-md nums-latin",
                          active
                            ? "border-slate-brand bg-slate-brand text-white"
                            : "border-white bg-white text-slate-brand hover:border-sage-brand",
                        )}
                        style={{ left: `${project.map.x}%`, top: `${project.map.y}%` }}
                        aria-label={`${project.name[lang]} — ${formatMoney(project.pricePerSqm)} ${t("communities.perSqm")}`}
                        aria-pressed={active}
                      >
                        {formatMoney(project.pricePerSqm)}
                        <span
                          className={cn(
                            "absolute start-1/2 top-full h-2.5 w-2.5 -translate-x-1/2 -translate-y-1 rotate-45 border-b border-e",
                            active ? "border-slate-brand bg-slate-brand" : "border-white bg-white",
                          )}
                          aria-hidden
                        />
                      </button>
                    );
                  })}

                  {mapProject ? (
                    <div className="absolute inset-x-3 bottom-3 z-20 md:inset-x-auto md:start-4 md:w-72">
                      <div className="rounded-2xl border border-white/70 bg-white/95 p-4 shadow-[0_18px_44px_-20px_rgba(30,41,59,0.35)] backdrop-blur">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-brand">
                              {mapProject.name[lang]}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                              {mapProject.location[lang]}
                            </p>
                          </div>
                          <StatusBadge
                            status={mapProject.status}
                            label={statusLabel(mapProject.status, t)}
                          />
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <p className="nums-latin text-sm font-bold text-sage-brand">
                            {formatMoney(mapProject.pricePerSqm)}
                            <span className="ms-1 text-[10px] font-medium text-ink-muted">
                              {t("communities.perSqm")}
                            </span>
                          </p>
                          <button
                            type="button"
                            onClick={() => selectProject(mapProject.id, true)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-brand transition-colors hover:text-sage-brand"
                          >
                            {t("communities.viewProject")}
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </Reveal>

          <div className="lg:col-span-7">
            {filtered.length === 0 ? (
              <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-sage-border bg-sage-surface p-10 text-center">
                <Search className="h-8 w-8 text-sage-brand" aria-hidden />
                <p className="mt-4 text-sm font-semibold text-ink-secondary">
                  {t("communities.noResults")}
                </p>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2">
                {filtered.map((project, cardIndex) => (
                  <Reveal key={project.id} delay={cardIndex * 70}>
                    <article
                      className={cn(
                        "group flex h-full flex-col overflow-hidden rounded-3xl border bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_-32px_rgba(30,41,59,0.35)]",
                        selectedProject?.id === project.id
                          ? "border-sage-brand ring-2 ring-sage-tint"
                          : "border-card-border",
                      )}
                    >
                      <MiniSlideshow project={project} />
                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="truncate text-base font-bold text-slate-brand">
                              {project.name[lang]}
                            </h3>
                            <p className="mt-1 flex items-center gap-1.5 truncate text-[11px] text-ink-muted">
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                              {project.location[lang]}
                            </p>
                          </div>
                          <p className="nums-latin shrink-0 text-end">
                            <span className="block text-lg font-bold text-sage-brand">
                              {formatMoney(project.pricePerSqm)}
                            </span>
                            <span className="block text-[10px] font-medium text-ink-muted">
                              {t("communities.perSqm")}
                            </span>
                          </p>
                        </div>

                        <p className="mt-3 line-clamp-2 text-xs leading-6 text-ink-secondary">
                          {project.tagline[lang]}
                        </p>

                        <div className="mt-4">
                          <div className="mb-1.5 flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-ink-secondary">
                              {t("communities.completion")}
                            </span>
                            <span className="nums-latin font-bold text-slate-brand">
                              {project.completion}%
                            </span>
                          </div>
                          <div
                            className="h-1.5 overflow-hidden rounded-full bg-sage-surface"
                            role="progressbar"
                            aria-valuenow={project.completion}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${project.name[lang]} ${t("communities.completion")}`}
                          >
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-sage-brand to-[#4E8A78] transition-all duration-700"
                              style={{ width: `${project.completion}%` }}
                            />
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-divider pt-4 text-[11px] text-ink-muted">
                          <span className="inline-flex items-center gap-1.5">
                            <Layers className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                            {project.floors} {t("communities.floors")}
                          </span>
                          {project.sunFacing ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Sun className="h-3.5 w-3.5 text-[#B45309]" aria-hidden />
                              {t("floor.sunFacing")}
                            </span>
                          ) : null}
                          <span className="inline-flex items-center gap-1.5">
                            <Building className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                            {project.serial}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => selectProject(project.id, true)}
                          className={buttonClasses("outline", "sm", "mt-5 w-full")}
                        >
                          {t("communities.viewProject")}
                          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                        </button>
                      </div>
                    </article>
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export { statusLabel };