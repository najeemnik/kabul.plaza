"use client";

import { useMemo, useState, type CSSProperties } from "react";
import {
  Building2,
  Check,
  Lock,
  MessageCircle,
  Ruler,
  Sun,
  Wallet,
} from "lucide-react";
import { formatNumber } from "@/data/projects";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { useSiteContact, whatsappHref } from "@/lib/site-content";
import { Reveal, SectionHeading, buttonClasses, cn } from "./ui";

function RangeField({
  id,
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-xs font-semibold text-ink-secondary">
          {label}
        </label>
        <output
          htmlFor={id}
          className="nums-latin rounded-full bg-sage-tint px-3 py-1 text-xs font-bold text-sage-dark"
        >
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="kp-range"
        dir="ltr"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ "--fill": `${pct}%` } as CSSProperties}
      />
      <div
        className="nums-latin mt-1.5 flex justify-between text-[10px] text-ink-muted"
        dir="ltr"
      >
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

export function FloorSelector() {
  const { t, lang } = useI18n();
  const { formatMoney, whatsapp, phone } = useSiteContact();
  const { projectList, selectedProject, selectProject } = useUI();
  const [floorByProject, setFloorByProject] = useState<Record<string, number>>({});
  const [area, setArea] = useState(120);
  const [downPct, setDownPct] = useState(40);
  const [months, setMonths] = useState(18);

  const availableFloors = useMemo(
    () =>
      selectedProject
        ? Array.from({ length: selectedProject.floors }, (_, i) => i + 1).filter(
            (value) => !selectedProject.soldOutFloors.includes(value),
          )
        : [],
    [selectedProject],
  );

  if (!selectedProject) {
    return (
      <section id="residence-selector" className="bg-sage-surface py-20 md:py-28">
        <div className="kp-container">
          <div className="rounded-3xl border border-dashed border-sage-border bg-white p-10 text-center text-sm text-ink-secondary">
            {t("communities.noResults")}
          </div>
        </div>
      </section>
    );
  }

  if (availableFloors.length === 0) {
    return (
      <section id="residence-selector" className="bg-sage-surface py-20 md:py-28" aria-labelledby="floor-title" tabIndex={-1}>
        <div className="kp-container">
          <Reveal><SectionHeading eyebrow={t("floor.eyebrow")} title={t("floor.title")} subtitle={t("floor.subtitle")} titleId="floor-title" /></Reveal>
          <div className="mt-10 rounded-3xl border border-card-border bg-white p-6 md:p-8">
            <label htmlFor="community-select" className="text-xs font-semibold text-ink-secondary">{t("floor.selectCommunity")}</label>
            <select id="community-select" value={selectedProject.id} onChange={(event) => selectProject(event.target.value)} className="mt-2 block max-w-full rounded-full border border-card-border bg-panel px-4 py-2.5 text-sm font-semibold text-slate-brand sm:ms-3 sm:mt-0 sm:inline-block">
              {projectList.map((project) => <option key={project.id} value={project.id}>{project.serial} · {project.name[lang]}</option>)}
            </select>
            <p className="mt-6 text-sm font-semibold text-ink-secondary" role="status">{t("floor.noneAvailable")}</p>
          </div>
        </div>
      </section>
    );
  }

  const floor =
    floorByProject[selectedProject.id] ??
    availableFloors[availableFloors.length - 1] ??
    1;
  const setFloor = (value: number) =>
    setFloorByProject((current) => ({ ...current, [selectedProject.id]: value }));

  const floorPrice = Math.round(
    selectedProject.pricePerSqm * (1 + Math.max(0, floor - 1) * 0.015),
  );
  const total = area * floorPrice;
  const downAmount = Math.round((total * downPct) / 100);
  const monthly = Math.round((total - downAmount) / months);
  const sunFacing =
    selectedProject.sunFacing && floor >= Math.ceil(selectedProject.floors / 2);

  const waMessage = t("floor.waMessage")
    .replace("{project}", selectedProject.name[lang])
    .replace("{serial}", selectedProject.serial)
    .replace("{floor}", String(floor))
    .replace("{area}", String(area))
    .replace("{total}", formatMoney(total));
  const waHref = `${whatsappHref(whatsapp || phone)}?text=${encodeURIComponent(waMessage.slice(0, 500))}`;

  return (
    <section
      id="residence-selector"
      className="bg-sage-surface py-20 md:py-28"
      aria-labelledby="floor-title"
      tabIndex={-1}
    >
      <div className="kp-container">
        <Reveal>
          <SectionHeading
            eyebrow={t("floor.eyebrow")}
            title={t("floor.title")}
            subtitle={t("floor.subtitle")}
            titleId="floor-title"
          />
        </Reveal>

        <Reveal delay={80}>
          <div className="mt-10 flex flex-col gap-4 rounded-3xl border border-card-border bg-white p-5 md:flex-row md:items-center md:justify-between md:px-7">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                <Building2 className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-muted">
                  {t("communities.selected")}
                </p>
                <p className="text-base font-bold text-slate-brand">
                  {selectedProject.name[lang]}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <label htmlFor="community-select" className="text-xs font-semibold text-ink-secondary">
                {t("floor.selectCommunity")}
              </label>
              <select
                id="community-select"
                value={selectedProject.id}
                onChange={(event) => selectProject(event.target.value)}
                className="min-w-0 flex-1 rounded-full border border-card-border bg-panel px-4 py-2.5 text-sm font-semibold text-slate-brand focus:border-sage-brand focus:outline-none focus:ring-2 focus:ring-sage-tint md:min-w-56"
              >
                {projectList.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.serial} · {project.name[lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Reveal>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-7" delay={100}>
            <div className="h-full rounded-3xl border border-card-border bg-white p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-brand">
                  {t("floor.floorGrid")}
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-[10px] font-semibold text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-sage-brand" aria-hidden />
                    {t("floor.available")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5D1]" aria-hidden />
                    {t("floor.soldOut")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Sun className="h-3 w-3 text-[#B45309]" aria-hidden />
                    {t("floor.sunFacing")}
                  </span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-4 gap-2.5 sm:grid-cols-7">
                {Array.from({ length: selectedProject.floors }, (_, i) => i + 1).map(
                  (value) => {
                    const soldOut = selectedProject.soldOutFloors.includes(value);
                    const active = floor === value;
                    const floorSun =
                      selectedProject.sunFacing &&
                      value >= Math.ceil(selectedProject.floors / 2);
                    return (
                      <button
                        key={value}
                        type="button"
                        disabled={soldOut}
                        onClick={() => setFloor(value)}
                        aria-pressed={active}
                        aria-label={`${t("floor.floor")} ${value} · F-${String(
                          value,
                        ).padStart(2, "0")} — ${
                          soldOut ? t("floor.soldOut") : t("floor.available")
                        }`}
                        className={cn(
                          "relative flex aspect-square flex-col items-center justify-center rounded-2xl border text-xs font-bold transition-all duration-200",
                          soldOut
                            ? "cursor-not-allowed border-divider bg-limestone text-ink-muted/60"
                            : active
                              ? "border-sage-brand bg-sage-brand text-white shadow-[0_10px_24px_-12px_rgba(46,90,80,0.6)]"
                              : "border-card-border bg-panel text-slate-brand hover:-translate-y-0.5 hover:border-sage-brand hover:bg-sage-tint",
                        )}
                      >
                        {soldOut ? (
                          <Lock className="mb-1 h-3 w-3" aria-hidden />
                        ) : floorSun ? (
                          <Sun
                            className={cn(
                              "mb-1 h-3 w-3",
                              active ? "text-[#FDE9C8]" : "text-[#B45309]",
                            )}
                            aria-hidden
                          />
                        ) : null}
                        <span className={cn("nums-latin", soldOut && "line-through")}>
                          F-{String(value).padStart(2, "0")}
                        </span>
                      </button>
                    );
                  },
                )}
              </div>

              <div className="mt-7 grid gap-4 border-t border-divider pt-6 sm:grid-cols-2">
                <div className="rounded-2xl bg-sage-surface p-4">
                  <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                    <Sun className="h-3.5 w-3.5 text-[#B45309]" aria-hidden />
                    {t("floor.floor")} {floor}
                  </p>
                  <p className="mt-2 text-sm font-bold text-slate-brand">
                    {sunFacing ? t("floor.sunFacing") : t("floor.shaded")}
                  </p>
                  <p className="nums-latin mt-1 text-xs text-ink-secondary">
                    {formatMoney(floorPrice)} {t("communities.perSqm")}
                  </p>
                </div>
                <div className="rounded-2xl bg-limestone p-4">
                  <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                    <Ruler className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                    {t("floor.area")}
                  </p>
                  <p className="nums-latin mt-2 text-sm font-bold text-slate-brand">
                    {formatNumber(area, lang)} {t("floor.sqm")}
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {t("floor.pricePerSqm")}: {formatMoney(floorPrice)}
                  </p>
                </div>
              </div>

              <div className="mt-7">
                <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                  {t("floor.highlights")}
                </h4>
                <ul className="mt-3 space-y-2.5">
                  {[t("floor.h1"), t("floor.h2"), t("floor.h3")].map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-xs leading-6 text-ink-secondary"
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sage-tint text-sage-brand">
                        <Check className="h-3 w-3" aria-hidden />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-5" delay={140}>
            <div className="h-full rounded-3xl border border-card-border bg-white p-6 shadow-[0_24px_70px_-44px_rgba(30,41,59,0.4)] md:p-8">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-brand">
                  {t("floor.monthly")}
                </h3>
                <span className="rounded-full bg-sage-tint px-3 py-1 text-[10px] font-bold text-sage-dark">
                  {t("floor.perMonth")}
                </span>
              </div>

              <div className="mt-6 space-y-6">
                <RangeField
                  id="area"
                  label={t("floor.area")}
                  value={area}
                  display={`${formatNumber(area, lang)} ${t("floor.sqm")}`}
                  min={60}
                  max={320}
                  step={5}
                  onChange={setArea}
                />
                <RangeField
                  id="down-payment"
                  label={t("floor.downPayment")}
                  value={downPct}
                  display={`${formatNumber(downPct, lang)}%`}
                  min={25}
                  max={80}
                  step={5}
                  onChange={setDownPct}
                />
                <RangeField
                  id="duration"
                  label={t("floor.duration")}
                  value={months}
                  display={`${formatNumber(months, lang)} ${t("floor.months")}`}
                  min={6}
                  max={36}
                  step={1}
                  onChange={setMonths}
                />
              </div>

              <dl className="mt-7 space-y-3 border-t border-divider pt-6">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <dt className="text-ink-muted">{t("floor.totalPrice")}</dt>
                  <dd className="nums-latin font-bold text-slate-brand">
                    {formatMoney(total)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <dt className="text-ink-muted">
                    {t("floor.downPayment")} ({downPct}%)
                  </dt>
                  <dd className="nums-latin font-bold text-slate-brand">
                    {formatMoney(downAmount)}
                  </dd>
                </div>
                <div className="flex items-end justify-between gap-3 rounded-2xl bg-slate-brand p-5 text-white">
                  <dt className="text-xs font-medium text-white/75">
                    {t("floor.monthly")}
                  </dt>
                  <dd className="nums-latin text-end">
                    <span className="block text-2xl font-bold md:text-3xl">
                      {formatMoney(monthly)}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-white/70">
                      {t("floor.perMonth")}
                    </span>
                  </dd>
                </div>
              </dl>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses("sage", "lg", "mt-6 w-full")}
              >
                <MessageCircle className="h-5 w-5" aria-hidden />
                {t("floor.whatsapp")}
              </a>
              <p className="mt-4 flex items-start gap-2 text-[10px] leading-5 text-ink-muted">
                <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage-brand" aria-hidden />
                {t("floor.floorPlan")}
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export { RangeField };