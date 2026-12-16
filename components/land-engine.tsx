"use client";

import { SectionBackground } from "./section-background";

import {
  useEffect,
  useState,
  type FormEvent,
} from "react";
import {
  BadgeCheck,
  Banknote,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileSignature,
  HardHat,
  Home,
  Landmark,
  Loader2,
  Send,
  ShieldCheck,
  Sun,
  Users,
} from "lucide-react";
import { formatNumber } from "@/data/projects";
import { useI18n } from "@/lib/i18n";
import { useSiteContact, whatsappHref } from "@/lib/site-content";
import { useUI, type LandTab } from "@/lib/ui-context";
import {
  Button,
  Card,
  FieldLabel,
  Reveal,
  SectionHeading,
  inputClasses,
  cn,
} from "./ui";
import { RangeField } from "./floor-selector";

const tiers = {
  prime: { landowner: 0.42, kp: 0.58 },
  main: { landowner: 0.37, kp: 0.63 },
  secondary: { landowner: 0.32, kp: 0.68 },
} as const;

type Tier = keyof typeof tiers;

interface LandStats {
  totalRegistrations: number;
  buyRegistrations: number;
  buildRegistrations: number;
  totalAreaSqm: number;
}

interface LandFormState {
  fullName: string;
  phone: string;
  areaSqm: string;
  allowedFloors: string;
  deedStatus: string;
  message: string;
  country: string;
  location: string;
  email: string;
  website: string;
}

const initialForm: LandFormState = {
  fullName: "",
  phone: "",
  areaSqm: "",
  allowedFloors: "",
  deedStatus: "sharia",
  message: "",
  country: "",
  location: "",
  email: "",
  website: "",
};

export function LandEngine() {
  const { t, ta, lang } = useI18n();
  const contact = useSiteContact();
  const { landTab, setLandTab } = useUI();
  const [plotArea, setPlotArea] = useState(1200);
  const [floors, setFloors] = useState(10);
  const [tier, setTier] = useState<Tier>("main");
  const [form, setForm] = useState<LandFormState>(initialForm);
  const [errors, setErrors] = useState<Partial<Record<keyof LandFormState, boolean>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error" | "rate">(
    "idle",
  );
  const [stats, setStats] = useState<LandStats | null>(null);
  const [statsLoaded, setStatsLoaded] = useState(false);

  const loadStats = async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/land", { signal, cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { stats?: Partial<LandStats> };
      setStats({
        totalRegistrations: Number(data.stats?.totalRegistrations ?? 0),
        buyRegistrations: Number(data.stats?.buyRegistrations ?? 0),
        buildRegistrations: Number(data.stats?.buildRegistrations ?? 0),
        totalAreaSqm: Number(data.stats?.totalAreaSqm ?? 0),
      });
    } catch {
      /* network errors leave aggregate statistics empty */
    } finally {
      setStatsLoaded(true);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadStats(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const split = tiers[tier];
  const buildable = Math.round(plotArea * floors * 0.68);
  const landownerSqm = Math.round(buildable * split.landowner);
  const kpSqm = buildable - landownerSqm;
  const units = Math.max(1, Math.round(landownerSqm / 140));
  const addedValue = Math.round(
    24 + floors * 1.2 + (tier === "prime" ? 10 : tier === "main" ? 5 : 0),
  );
  const biswa = plotArea / 100;
  const jerib = plotArea / 2000;

  const guarantees = ta<{ title: string; desc: string }[]>("land.guarantees");
  const buySteps = ta<{ title: string; desc: string }[]>("land.buySteps");
  const comparePoints = ta<string[]>("land.comparePoints");

  const guaranteeIcons = [FileSignature, Home, Sun, HardHat];

  const validate = () => {
    const next: Partial<Record<keyof LandFormState, boolean>> = {};
    if (form.fullName.trim().length < 2) next.fullName = true;
    if (!/^[+0-9()\s-]{6,30}$/.test(form.phone.trim())) next.phone = true;
    const area = Number(form.areaSqm);
    if (!Number.isFinite(area) || area < 50 || area > 100000) next.areaSqm = true;
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = true;
    if (form.message.length > 600) next.message = true;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) {
      setStatus("error");
      return;
    }
    setStatus("sending");
    try {
      const response = await fetch("/api/land", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programType: landTab,
          fullName: form.fullName,
          phone: form.phone,
          areaSqm: Number(form.areaSqm),
          allowedFloors: form.allowedFloors ? Number(form.allowedFloors) : null,
          frontageTier: tier,
          deedStatus: form.deedStatus,
          message: [form.country && `Country of residence: ${form.country}`, form.location && `Land location: ${form.location}`, form.email && `Email: ${form.email}`, form.message].filter(Boolean).join("\n"),
          locale: lang,
          website: form.website,
        }),
      });
      if (response.status === 429) {
        setStatus("rate");
        return;
      }
      if (!response.ok) {
        setStatus("error");
        return;
      }
      setStatus("success");
      setForm(initialForm);
      setErrors({});
      void loadStats();
    } catch {
      setStatus("error");
    }
  };

  const update = <K extends keyof LandFormState>(key: K, value: LandFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: false }));
  };

  return (
    <section id="land" className="kp-section-with-background bg-sage-surface py-20 md:py-28" aria-labelledby="land-title" tabIndex={-1}>
      <SectionBackground section="land" />
      <div className="kp-container">
        <Reveal>
          <SectionHeading
            eyebrow={t("land.eyebrow")}
            title={t("land.title")}
            subtitle={t("land.subtitle")}
            titleId="land-title"
          />
        </Reveal>

        <Reveal delay={80}>
          <div
            className="mt-10 inline-flex w-full max-w-xl rounded-full border border-sage-border bg-white p-1.5 shadow-sm"
            role="tablist"
            aria-label={t("land.eyebrow")}
          >
            {(["buy", "build"] as LandTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={landTab === tab}
                onClick={() => setLandTab(tab)}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-bold transition-all duration-300 sm:text-sm",
                  landTab === tab
                    ? "bg-slate-brand text-white shadow-sm"
                    : "text-ink-secondary hover:text-slate-brand",
                )}
              >
                {tab === "buy" ? (
                  <Banknote className="h-4 w-4" aria-hidden />
                ) : (
                  <Building2 className="h-4 w-4" aria-hidden />
                )}
                {tab === "buy" ? t("land.buyTab") : t("land.buildTab")}
              </button>
            ))}
          </div>
        </Reveal>

        {landTab === "buy" ? (
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            <Reveal className="lg:col-span-7">
              <Card className="h-full p-7 md:p-9">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                    <Landmark className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="font-display text-xl text-slate-brand md:text-2xl">
                    {t("land.buyTitle")}
                  </h3>
                </div>
                <p className="mt-4 text-sm leading-7 text-ink-secondary">
                  {t("land.buyDesc")}
                </p>
                <ol className="mt-7 space-y-5">
                  {buySteps.map((step, index) => (
                    <li key={step.title} className="flex gap-4">
                      <span className="nums-latin flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-sage-border bg-sage-tint text-sm font-bold text-sage-dark">
                        {index + 1}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-brand">{step.title}</p>
                        <p className="mt-1 text-xs leading-6 text-ink-secondary">
                          {step.desc}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </Card>
            </Reveal>
            <Reveal className="lg:col-span-5" delay={100}>
              <Card className="h-full bg-limestone p-7 md:p-9">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-6 w-6 text-sage-brand" aria-hidden />
                  <h3 className="font-display text-xl text-slate-brand">
                    {t("land.compareTitle")}
                  </h3>
                </div>
                <ul className="mt-6 space-y-4">
                  {comparePoints.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-3 rounded-2xl border border-divider bg-white p-4 text-xs leading-6 text-ink-secondary"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-sage-brand"
                        aria-hidden
                      />
                      {point}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 rounded-2xl bg-slate-brand p-5 text-white">
                  <p className="flex items-center gap-2 text-xs font-semibold text-white/75">
                    <CalendarClock className="h-4 w-4" aria-hidden />
                    {t("topbar.hours")}
                  </p>
                  <p className="mt-2 text-sm font-bold">{t("topbar.trust")}</p>
                </div>
              </Card>
            </Reveal>
          </div>
        ) : (
          <div className="mt-8 space-y-8">
            <div className="grid gap-8 lg:grid-cols-12">
              <Reveal className="lg:col-span-5">
                <Card className="h-full p-7 md:p-8">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                      <Building2 className="h-5 w-5" aria-hidden />
                    </span>
                    <h3 className="font-display text-xl text-slate-brand">
                      {t("land.buildTitle")}
                    </h3>
                  </div>
                  <p className="mt-4 text-xs leading-6 text-ink-secondary">
                    {t("land.buildDesc")}
                  </p>

                  <div className="mt-7 space-y-6">
                    <RangeField
                      id="plot-area"
                      label={t("land.plotArea")}
                      value={plotArea}
                      display={`${formatNumber(plotArea, lang)} ${t("floor.sqm")}`}
                      min={300}
                      max={3000}
                      step={50}
                      onChange={setPlotArea}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-sage-surface p-4">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                          {t("land.biswa")}
                        </p>
                        <p className="nums-latin mt-1.5 text-lg font-bold text-slate-brand">
                          {formatNumber(biswa, lang, 1)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-limestone p-4">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                          {t("land.jerib")}
                        </p>
                        <p className="nums-latin mt-1.5 text-lg font-bold text-slate-brand">
                          {formatNumber(jerib, lang, 2)}
                        </p>
                      </div>
                    </div>
                    <RangeField
                      id="permitted-floors"
                      label={t("land.permittedFloors")}
                      value={floors}
                      display={formatNumber(floors, lang)}
                      min={4}
                      max={18}
                      step={1}
                      onChange={setFloors}
                    />
                    <div>
                      <FieldLabel htmlFor="frontage">{t("land.frontage")}</FieldLabel>
                      <select
                        id="frontage"
                        value={tier}
                        onChange={(event) => setTier(event.target.value as Tier)}
                        className={inputClasses}
                      >
                        <option value="prime">{t("land.tierPrime")}</option>
                        <option value="main">{t("land.tierMain")}</option>
                        <option value="secondary">{t("land.tierSecondary")}</option>
                      </select>
                      <p className="mt-2 text-[10px] text-ink-muted">{t("land.tierNote")}</p>
                    </div>
                  </div>
                </Card>
              </Reveal>

              <Reveal className="lg:col-span-7" delay={100}>
                <div className="grid h-full gap-4 sm:grid-cols-2">
                  <Card className="flex flex-col justify-between p-6">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                        {t("land.totalBuildable")}
                      </p>
                      <Building2 className="h-4 w-4 text-sage-brand" aria-hidden />
                    </div>
                    <p className="nums-latin mt-6 text-3xl font-bold text-slate-brand md:text-4xl">
                      {formatNumber(buildable, lang)}
                      <span className="ms-2 text-sm font-semibold text-ink-muted">
                        {t("floor.sqm")}
                      </span>
                    </p>
                    <p className="mt-2 text-[11px] text-ink-muted">
                      {formatNumber(plotArea, lang)} {t("floor.sqm")} × {floors} × 68%
                    </p>
                  </Card>

                  <Card className="flex flex-col justify-between border-sage-border bg-sage-tint p-6">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sage-dark">
                        {t("land.landownerShare")}
                      </p>
                      <Users className="h-4 w-4 text-sage-brand" aria-hidden />
                    </div>
                    <p className="nums-latin mt-6 text-3xl font-bold text-sage-dark md:text-4xl">
                      {Math.round(split.landowner * 100)}%
                    </p>
                    <p className="mt-2 text-[11px] leading-5 text-sage-dark/80">
                      {formatNumber(landownerSqm, lang)} {t("floor.sqm")} · ≈ {units}{" "}
                      {t("land.units")}
                    </p>
                  </Card>

                  <Card className="flex flex-col justify-between p-6">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                        {t("land.kpShare")}
                      </p>
                      <Landmark className="h-4 w-4 text-sage-brand" aria-hidden />
                    </div>
                    <p className="nums-latin mt-6 text-3xl font-bold text-slate-brand md:text-4xl">
                      {Math.round(split.kp * 100)}%
                    </p>
                    <p className="mt-2 text-[11px] text-ink-muted">
                      {formatNumber(kpSqm, lang)} {t("floor.sqm")}
                    </p>
                  </Card>

                  <Card className="flex flex-col justify-between bg-slate-brand p-6 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
                        {t("land.addedValue")}
                      </p>
                      <BadgeCheck className="h-4 w-4 text-[#A7D7C5]" aria-hidden />
                    </div>
                    <p className="nums-latin mt-6 text-3xl font-bold md:text-4xl">
                      +{addedValue}%
                    </p>
                    <p className="mt-2 text-[11px] text-white/70">
                      {t("land.compareTitle")}
                    </p>
                  </Card>
                </div>
              </Reveal>
            </div>

            <Reveal>
              <div>
                <h3 className="text-sm font-bold text-slate-brand">
                  {t("land.guaranteesTitle")}
                </h3>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {guarantees.map((item, index) => {
                    const Icon = guaranteeIcons[index] ?? ShieldCheck;
                    return (
                      <Card key={item.title} className="p-5">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sage-tint text-sage-brand">
                          <Icon className="h-5 w-5" aria-hidden />
                        </span>
                        <p className="mt-4 text-sm font-bold text-slate-brand">
                          {item.title}
                        </p>
                        <p className="mt-2 text-[11px] leading-6 text-ink-secondary">
                          {item.desc}
                        </p>
                      </Card>
                    );
                  })}
                </div>
              </div>
            </Reveal>
          </div>
        )}

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <Card className="p-7 md:p-9">
              <h3 className="font-display text-xl text-slate-brand md:text-2xl">
                {t("land.formTitle")}
              </h3>
              <p className="mt-2 text-xs leading-6 text-ink-secondary">
                {t("land.formSubtitle")}
              </p>

              <form className="mt-7 space-y-5" onSubmit={submit} noValidate>
                <div
                  className="absolute -start-[9999px] h-px w-px overflow-hidden opacity-0"
                  aria-hidden
                >
                  <label htmlFor="land-website">Website</label>
                  <input
                    id="land-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={(event) => update("website", event.target.value)}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="land-program">{t("land.programType")}</FieldLabel>
                    <select
                      id="land-program"
                      value={landTab}
                      onChange={(event) => setLandTab(event.target.value as LandTab)}
                      className={inputClasses}
                    >
                      <option value="buy">{t("land.buyOption")}</option>
                      <option value="build">{t("land.buildOption")}</option>
                    </select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="land-name" required>
                      {t("land.fullName")}
                    </FieldLabel>
                    <input
                      id="land-name"
                      type="text"
                      required
                      maxLength={120}
                      value={form.fullName}
                      onChange={(event) => update("fullName", event.target.value)}
                      aria-invalid={errors.fullName || undefined}
                      className={cn(inputClasses, errors.fullName && "border-[#B45309]")}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="land-phone" required>
                      {t("land.phone")}
                    </FieldLabel>
                    <input
                      id="land-phone"
                      type="tel"
                      required
                      dir="ltr"
                      maxLength={30}
                      placeholder="+93 70 777 7677"
                      value={form.phone}
                      onChange={(event) => update("phone", event.target.value)}
                      aria-invalid={errors.phone || undefined}
                      className={cn(
                        inputClasses,
                        "text-start",
                        errors.phone && "border-[#B45309]",
                      )}
                    />
                  </div>
                  {([
                    ["country", lang === "en" ? "Country of residence" : lang === "fa" ? "کشور محل اقامت" : "د اوسېدو هېواد"],
                    ["location", lang === "en" ? "Land location in Afghanistan" : lang === "fa" ? "موقعیت زمین در افغانستان" : "په افغانستان کې د ځمکې موقعیت"],
                    ["email", lang === "en" ? "Email (optional)" : lang === "fa" ? "ایمیل (اختیاری)" : "برېښنالیک (اختیاري)"],
                  ] as const).map(([key, label]) => (
                    <div key={key}>
                      <FieldLabel htmlFor={`land-${key}`}>{label}</FieldLabel>
                      <input id={`land-${key}`} type={key === "email" ? "email" : "text"} maxLength={100} value={form[key]} onChange={(event) => update(key, event.target.value)} aria-invalid={errors[key] || undefined} className={cn(inputClasses, errors[key] && "border-[#B45309]")} />
                    </div>
                  ))}
                  <div>
                    <FieldLabel htmlFor="land-area" required>
                      {t("land.area")}
                    </FieldLabel>
                    <input
                      id="land-area"
                      type="number"
                      required
                      min={50}
                      max={100000}
                      inputMode="numeric"
                      value={form.areaSqm}
                      onChange={(event) => update("areaSqm", event.target.value)}
                      aria-invalid={errors.areaSqm || undefined}
                      className={cn(inputClasses, errors.areaSqm && "border-[#B45309]")}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="land-floors">{t("land.floors")}</FieldLabel>
                    <input
                      id="land-floors"
                      type="number"
                      min={1}
                      max={40}
                      inputMode="numeric"
                      value={form.allowedFloors}
                      onChange={(event) => update("allowedFloors", event.target.value)}
                      className={inputClasses}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="land-deed">{t("land.deedStatus")}</FieldLabel>
                    <select
                      id="land-deed"
                      value={form.deedStatus}
                      onChange={(event) => update("deedStatus", event.target.value)}
                      className={inputClasses}
                    >
                      <option value="sharia">{t("land.deedSharia")}</option>
                      <option value="court">{t("land.deedCourt")}</option>
                      <option value="pending">{t("land.deedPending")}</option>
                      <option value="none">{t("land.deedNone")}</option>
                    </select>
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="land-message">{t("land.message")}</FieldLabel>
                  <textarea
                    id="land-message"
                    rows={4}
                    maxLength={600}
                    value={form.message}
                    onChange={(event) => update("message", event.target.value)}
                    aria-invalid={errors.message || undefined}
                    className={cn(inputClasses, "resize-y", errors.message && "border-[#B45309]")}
                  />
                </div>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <Button type="submit" arrow disabled={status === "sending"}>
                    {status === "sending" ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden />
                    )}
                    {status === "sending" ? t("land.sending") : t("land.submit")}
                  </Button>
                  <p className="flex items-center gap-2 text-[10px] text-ink-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                    {t("land.privacy")}
                  </p>
                </div>

                <div aria-live="polite" role="status">
                  {status === "success" ? (
                    <p className="flex items-start gap-2 rounded-2xl border border-sage-border bg-sage-tint p-4 text-xs leading-6 text-sage-dark">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      {t("land.success")}
                    </p>
                  ) : null}
                  {status === "error" ? (
                    <p className="rounded-2xl border border-[#F3D9A4] bg-[#FEF6E7] p-4 text-xs leading-6 text-[#9A6700]">
                      {t("land.error")}
                    </p>
                  ) : null}
                  {status === "rate" ? (
                    <p className="rounded-2xl border border-[#F3D9A4] bg-[#FEF6E7] p-4 text-xs leading-6 text-[#9A6700]">
                      {t("land.rateLimited")}
                    </p>
                  ) : null}
                </div>
              </form>
            </Card>
          </Reveal>

          <Reveal className="lg:col-span-5" delay={100}>
            <Card className="h-full bg-limestone p-7 md:p-8">
<div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-brand">
                  <span className="relative flex h-2.5 w-2.5" aria-hidden>
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                  </span>
                  {t("land.statsTitle")}
                </h3>
                <p className="mt-1 text-[10px] text-ink-muted">
                  {t("land.statsSubtitle")}
                </p>
              </div>
              <span className="text-[10px] font-semibold text-ink-muted">
                {t("land.privacy")}
              </span>
            </div>

            <div className="mt-5">
              {!statsLoaded ? (
                <div className="grid grid-cols-2 gap-3" aria-hidden>
                  {[0, 1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-24 animate-pulse rounded-2xl border border-divider bg-white/70"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-divider bg-white p-4">
                    <p className="text-[10px] font-semibold text-ink-muted">
                      {t("land.totalRegistrations")}
                    </p>
                    <p className="nums-latin mt-2 text-2xl font-bold text-slate-brand">
                      {formatNumber(stats?.totalRegistrations ?? 0, lang)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-divider bg-white p-4">
                    <p className="text-[10px] font-semibold text-ink-muted">
                      {t("land.buyRegistrations")}
                    </p>
                    <p className="nums-latin mt-2 text-2xl font-bold text-sage-brand">
                      {formatNumber(stats?.buyRegistrations ?? 0, lang)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-divider bg-white p-4">
                    <p className="text-[10px] font-semibold text-ink-muted">
                      {t("land.buildRegistrations")}
                    </p>
                    <p className="nums-latin mt-2 text-2xl font-bold text-sage-brand">
                      {formatNumber(stats?.buildRegistrations ?? 0, lang)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-divider bg-white p-4">
                    <p className="text-[10px] font-semibold text-ink-muted">
                      {t("land.totalArea")}
                    </p>
                    <p className="nums-latin mt-2 text-lg font-bold text-slate-brand">
                      {formatNumber(stats?.totalAreaSqm ?? 0, lang)}
                      <span className="ms-1 text-[10px] font-medium text-ink-muted">
                        {t("floor.sqm")}
                      </span>
                    </p>
                  </div>
                </div>
              )}
              <p className="mt-4 flex items-center gap-2 text-[10px] leading-5 text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-sage-brand" aria-hidden />
                {t("land.statsPrivacy")}
              </p>
            </div>

              <div className="mt-6 rounded-2xl bg-slate-brand p-5 text-white">
                <p className="text-xs font-semibold text-white/70">
                  {t("land.compareTitle")}
                </p>
                <p className="mt-2 text-sm font-bold leading-6">
                  {t("hero.ctaBuild")}
                </p>
                <a
                  href={whatsappHref(contact.whatsapp || contact.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#A7D7C5] transition-colors hover:text-white"
                >
                  <MessageCircleIcon />
                  {t("floor.whatsapp")}
                </a>
              </div>
            </Card>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function MessageCircleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}