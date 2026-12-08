"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { homeCopy } from "@/lib/home-copy";
import { conceptProjectImage } from "@/lib/concept-project-images";
import { mapCopy } from "@/lib/map-copy";
import { statusLabel } from "@/lib/project-status";
import { ProjectMap } from "./project-map";
import {
  ArrowUpRight,
  Building,
  Layers,
  MapPin,
  Search,
  Sun,
} from "lucide-react";
import { type Project, type ProjectStatus } from "@/data/projects";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { useSiteContact } from "@/lib/site-content";
import { Pill, Reveal, SectionHeading, StatusBadge, buttonClasses, cn } from "./ui";

type Filter = "all" | ProjectStatus;

function MiniSlideshow({ project }: { project: Project }) {
  const { t, lang } = useI18n();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % project.gallery.length),
      4200,
    );
    return () => window.clearInterval(timer);
  }, [paused, project.gallery.length]);

  return (
    <div
      className="relative aspect-[16/10] overflow-hidden bg-limestone"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {project.gallery.map((src, imageIndex) => {
        const concept = src === "/images/project-placeholder.svg" ? conceptProjectImage(project.serial) : null;
        return <div
          key={src}
          className={cn(
            "absolute inset-0 transition-opacity duration-700",
            imageIndex === index ? "opacity-100" : "opacity-0",
          )}
          aria-hidden={imageIndex !== index}
        >
          <Image
            src={concept || src}
            alt={concept ? homeCopy[lang].projectConcept : `${project.name[lang]} — ${imageIndex + 1}`}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover"
          />
          {concept ? <span className="absolute bottom-3 start-3 z-10 max-w-[80%] bg-[#172b25]/95 px-2.5 py-2 text-[11px] font-bold leading-4 text-white">{homeCopy[lang].projectConcept}</span> : null}
        </div>;
      })}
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
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-slate-brand/55 to-transparent p-3.5 pt-8">
<span />
        <div className="pointer-events-auto flex items-center gap-1.5">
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

export function Communities({ databaseAvailable = true }: { databaseAvailable?: boolean }) {
  const { t, lang } = useI18n();
  const { formatMoney } = useSiteContact();
  const { projectList, selectedProject, selectProject } = useUI();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState("");
  const districts = useMemo(() => {
    const unique = new Map<string, NonNullable<Project["district"]>>();
    for (const project of projectList) if (project.district?.en) unique.set(project.district.en, project.district);
    return [...unique.values()].sort((a, b) => a[lang].localeCompare(b[lang]));
  }, [projectList, lang]);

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
      const districtMatch = !district || (district === "missing" ? !project.district?.en : `district:${project.district?.en}` === district);
      return statusMatch && searchMatch && districtMatch;
    });
  }, [filter, query, projectList, district]);

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: t("communities.filterAll") },
    { id: "active", label: t("communities.filterActive") },
    { id: "pre_sale", label: t("communities.filterPreSale") },
    { id: "coming_soon", label: t("communities.filterComing") },
    { id: "completed", label: t("communities.filterCompleted") },
  ];

  return (
    <section id="communities" className="py-20 md:py-28" aria-labelledby="communities-title">
      <div className="kp-container">
        <Reveal>
          <SectionHeading
            eyebrow={t("communities.eyebrow")}
            title={t("communities.title")}
            subtitle={t("communities.subtitle")}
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
            <div className="w-full lg:max-w-48"><label htmlFor="map-district" className="mb-2 block text-[11px] font-bold text-ink-muted">{mapCopy[lang].district}</label><select id="map-district" value={district} onChange={event => setDistrict(event.target.value)} className="w-full rounded-full border border-card-border bg-panel px-4 py-3 text-sm"><option value="">{mapCopy[lang].allDistricts}</option>{districts.map(item => <option key={item.en} value={`district:${item.en}`}>{item[lang]}</option>)}{projectList.some(project => !project.district?.en) ? <option value="missing">{mapCopy[lang].unknownDistrict}</option> : null}</select></div>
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

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-5"><div className="sticky top-28"><ProjectMap projects={filtered} databaseAvailable={databaseAvailable} /></div></div>

          <div className="min-w-0 lg:col-span-7">
            {filtered.length === 0 ? (
              <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-sage-border bg-sage-surface p-10 text-center">
                <Search className="h-8 w-8 text-sage-brand" aria-hidden />
                <p className="mt-4 text-sm font-semibold text-ink-secondary">
                  {t("communities.noResults")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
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

                        <Link href={`/projects/${encodeURIComponent(project.slug || project.id)}?lang=${lang}`} className={buttonClasses("outline", "sm", "mt-5 w-full")}>
                          {homeCopy[lang].detail}<ArrowUpRight className="h-4 w-4" aria-hidden />
                        </Link>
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