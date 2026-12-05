"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Building2 } from "lucide-react";
import Image from "next/image";
import { safeImageSrc } from "@/lib/site-content";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { useSiteContact } from "@/lib/site-content";
import { CompareButton, CompareLink } from "./compare-control";
import { Reveal, SectionHeading } from "./ui";

export function RangeField({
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


type PublicUnit = { id: number; code: string; floor: number; buildingId: number | null; floorId: number | null; areaSqm: number; bedrooms: number | null; bathrooms: number | null; unitType: string | null; status: string; building: string | null; description: { fa: string; en: string; ps: string } | null; pricePerSqmMinor: number | null; media: { kind: string; url: string; alt: { fa: string; en: string; ps: string } }[] };
const copy = {
  fa: { title: "واحدهای ثبت‌شده", subtitle: "تنها واحدهای ثبت‌شده نمایش داده می‌شوند؛ وضعیت و قیمت را پیش از معامله با تیم فروش تأیید کنید.", loading: "در حال دریافت واحدها…", failed: "دریافت موجودی ممکن نیست. لطفاً بعداً دوباره تلاش کنید.", empty: "هنوز واحدی برای این پروژه ثبت نشده است. لطفاً با تیم فروش تماس بگیرید.", unit: "واحد", available: "آزاد", reserved: "رزرو", sold: "فروخته‌شده", unavailable: "غیرقابل فروش", unknown: "نامشخص", noPrice: "قیمت این واحد ثبت نشده است؛ با تیم فروش تماس بگیرید.", estimate: "محاسبه تخمینی؛ قرارداد و قیمت نهایی نیاز به تأیید دارند.", select: "برای محاسبه، یک واحد آزاد را انتخاب کنید.", remainder: "باقی‌مانده", note: "اقساط تقریبی است؛ به‌دلیل گردکردن، قسط آخر ممکن است متفاوت باشد." },
  en: { title: "Recorded apartments", subtitle: "Only recorded units are shown; confirm availability and price with sales before contracting.", loading: "Loading inventory…", failed: "Inventory is unavailable. Please try again later.", empty: "No units have been recorded for this project yet. Please contact sales.", unit: "Unit", available: "Available", reserved: "Reserved", sold: "Sold", unavailable: "Unavailable", unknown: "Unknown", noPrice: "No price has been recorded for this unit; contact sales.", estimate: "Estimate only; the final price and contract require confirmation.", select: "Choose an available unit to calculate payments.", remainder: "Remaining balance", note: "Installments are estimates; rounding may make the last payment different." },
  ps: { title: "ثبت شوي اپارتمانونه", subtitle: "یوازې ثبت شوي واحدونه ښودل کېږي؛ د قرارداد مخکې شتون او بیه له پلور څانګې سره تایید کړئ.", loading: "واحدونه ترلاسه کېږي…", failed: "موجودي ترلاسه نه شوه. وروسته بیا هڅه وکړئ.", empty: "د دې پروژې لپاره تراوسه واحد نه دی ثبت شوی. له پلور څانګې سره اړیکه ونیسئ.", unit: "واحد", available: "شته", reserved: "رزرو شوی", sold: "پلورل شوی", unavailable: "د پلور لپاره نه دی", unknown: "نامعلوم", noPrice: "د دې واحد بیه نه ده ثبت شوې؛ له پلور څانګې سره اړیکه ونیسئ.", estimate: "یوازې اټکل دی؛ وروستۍ بیه او قرارداد تایید ته اړتیا لري.", select: "د قسط حساب لپاره یو شته واحد وټاکئ.", remainder: "پاتې مبلغ", note: "قسطونه اټکلي دي؛ د ګردولو له امله وروستی قسط توپیر لرلی شي." },
} as const;

export function FloorSelector({ projectMode = false, onInquire, initialUnit }: { projectMode?: boolean; onInquire?: (unit: { id: number; code: string }) => void; initialUnit?: number }) {
  const { t, lang } = useI18n();
  const { selectedProject, projectList, selectProject } = useUI();
  const { currency, installments } = useSiteContact();
  const [result, setResult] = useState<{ project: string; inventory: PublicUnit[]; buildings: { id: number; name: string }[]; floors: { id: number; buildingId: number; number: number }[]; state: "ready" | "error" } | null>(null);
  const [buildingFilter, setBuildingFilter] = useState("");
  const [floorFilter, setFloorFilter] = useState("");
  const initialApplied = useRef<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [downPct, setDownPct] = useState(40);
  const [months, setMonths] = useState(18);
  const labels = copy[lang];
  const projectCode = selectedProject?.serial;

  useEffect(() => {
    if (!projectCode) return;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      fetch(`/api/public/inventory?project=${encodeURIComponent(projectCode)}`, { cache: "no-store", signal })
        .then(async response => {
          if (!response.ok) throw new Error("inventory unavailable");
          return response.json() as Promise<{ units: PublicUnit[]; buildings: { id: number; name: string }[]; floors: { id: number; buildingId: number; number: number }[] }>;
        })
        .then(data => {
          if (signal.aborted) return;
          setResult({ project: projectCode, inventory: data.units, buildings: data.buildings, floors: data.floors, state: "ready" });
          const initialKey = `${projectCode}:${initialUnit ?? ""}`;
          const initial = initialApplied.current !== initialKey ? initialUnit : undefined;
          initialApplied.current = initialKey;
          setSelected(current => data.units.some(unit => unit.id === initial && (projectMode || unit.status === "available")) ? initial! : data.units.some(unit => unit.id === current && (projectMode || unit.status === "available")) ? current : null);
        })
        .catch(() => { if (!signal.aborted) { setResult({ project: projectCode, inventory: [], buildings: [], floors: [], state: "error" }); setSelected(null); } });
    };
    load();
    window.addEventListener("focus", load);
    return () => { controller?.abort(); initialApplied.current = null; window.removeEventListener("focus", load); };
  }, [projectCode, projectMode, initialUnit]);

  const inventory = result && result.project === projectCode ? result.inventory : [];
  const state = result && result.project === projectCode ? result.state : "loading";
  const chosen = inventory.find(item => item.id === selected && (projectMode || item.status === "available"));
  const visibleUnits = projectMode ? inventory.filter(item => (!buildingFilter || item.buildingId === Number(buildingFilter)) && (!floorFilter || item.floorId === Number(floorFilter))) : inventory;
  const buildingList = result && result.project === projectCode ? result.buildings : [];
  const floorList = result && result.project === projectCode ? result.floors : [];
  // Unit prices are in minor units; use integer arithmetic for estimates.
  const total = chosen?.status === "available" && chosen.pricePerSqmMinor != null && chosen.pricePerSqmMinor > 0 ? BigInt(chosen.areaSqm) * BigInt(chosen.pricePerSqmMinor) : null;
  const selectedDown = Math.min(installments.maxDownPercent, Math.max(installments.minDownPercent, downPct));
  const selectedMonths = Math.min(installments.maxMonths, Math.max(installments.minMonths, months));
  const down = total === null ? null : (total * BigInt(selectedDown) + BigInt(50)) / BigInt(100);
  const remaining = total === null || down === null ? null : total - down;
  const monthly = remaining === null ? null : (remaining + BigInt(Math.floor(selectedMonths / 2))) / BigInt(selectedMonths);
  const locale = lang === "en" ? "en-US" : lang === "ps" ? "ps-AF" : "fa-AF";
  const money = (cents: bigint) => {
    const formatter = new Intl.NumberFormat(locale, { style: "currency", currency: currency.currency, currencyDisplay: currency.currencyDisplay, minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fraction = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }).format(Number(cents % BigInt(100)));
    return formatter.formatToParts(cents / BigInt(100)).map(part => part.type === "fraction" ? fraction : part.value).join("");
  };

  return <section id="residence-selector" className="bg-sage-surface py-20 md:py-28" tabIndex={-1}>
    <div className="kp-container">
      <Reveal><SectionHeading eyebrow={t("floor.eyebrow")} title={labels.title} subtitle={labels.subtitle} /></Reveal>
      <div className="mt-5"><CompareLink className="inline-flex rounded-lg border border-sage-brand px-4 py-2 text-sm font-bold text-sage-brand" /></div>
      <div className="mt-10 rounded-3xl border border-card-border bg-white p-5 md:p-8">
        {!projectMode ? <><label htmlFor="community-select" className="flex items-center gap-2 text-sm font-bold text-slate-brand"><Building2 className="h-5 w-5" aria-hidden />{t("floor.selectCommunity")}</label>
        <select id="community-select" className="mt-3 w-full rounded-xl border border-card-border bg-panel p-3 text-sm" value={selectedProject?.id ?? ""} onChange={event => { setSelected(null); selectProject(event.target.value); }}>
          {projectList.map(project => <option key={project.id} value={project.id}>{project.serial} · {project.name[lang]}</option>)}
        </select>
        </> : <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold">{lang === "en" ? "Building" : lang === "fa" ? "ساختمان" : "ودانۍ"}<select value={buildingFilter} onChange={e => { setBuildingFilter(e.target.value); setFloorFilter(""); setSelected(null); }} className="mt-2 block w-full rounded-xl border border-card-border bg-panel p-3 font-normal"><option value="">{lang === "en" ? "All buildings" : lang === "fa" ? "همه ساختمان‌ها" : "ټولې ودانۍ"}</option>{buildingList.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label className="text-sm font-bold">{t("floor.floor")}<select value={floorFilter} onChange={e => { setFloorFilter(e.target.value); setSelected(null); }} className="mt-2 block w-full rounded-xl border border-card-border bg-panel p-3 font-normal"><option value="">{lang === "en" ? "All recorded floors" : lang === "fa" ? "همه طبقات ثبت‌شده" : "ټول ثبت شوي پوړونه"}</option>{floorList.filter(f => !buildingFilter || f.buildingId === Number(buildingFilter)).map(f => <option key={f.id} value={f.id}>{buildingList.find(b => b.id === f.buildingId)?.name} · {f.number}</option>)}</select></label></div>}
        {projectMode && state === "ready" && !buildingList.length ? <p className="mt-4 text-sm text-ink-secondary">{lang === "en" ? "Building and floor structure has not been recorded yet." : lang === "fa" ? "ساختار ساختمان و طبقات هنوز ثبت نشده است." : "د ودانۍ او پوړونو جوړښت لا نه دی ثبت شوی."}</p> : null}
        {!selectedProject ? <p className="mt-6 text-sm">{t("communities.noResults")}</p> : state === "loading" ? <p className="mt-6 text-sm" role="status">{labels.loading}</p> : state === "error" ? <p className="mt-6 text-sm" role="alert">{labels.failed}</p> : inventory.length === 0 ? <p className="mt-6 text-sm text-ink-secondary">{labels.empty}</p> : <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleUnits.map(unit => {
              const status = unit.status === "available" || unit.status === "reserved" || unit.status === "sold" || unit.status === "unavailable" ? unit.status : "unknown";
              return <div key={unit.id}><button type="button" disabled={!projectMode && status !== "available"} aria-pressed={selected === unit.id} onClick={() => setSelected(unit.id)} className="w-full rounded-xl border border-card-border p-4 text-start text-sm disabled:cursor-not-allowed disabled:bg-panel disabled:opacity-70 aria-pressed:border-sage-brand aria-pressed:bg-sage-tint">
                <strong>{labels.unit} {unit.code}</strong><span className="mt-2 block">{unit.building ? `${unit.building} · ` : ""}{t("floor.floor")} {unit.floor} · {unit.areaSqm} {t("floor.sqm")}</span>{projectMode && unit.bedrooms !== null ? <span className="mt-1 block">{lang === "en" ? "Bedrooms" : lang === "fa" ? "اتاق خواب" : "د خوب خونې"}: {unit.bedrooms}</span> : null}<span className="mt-2 block font-bold">{labels[status]}</span>{projectMode && status === "available" && unit.pricePerSqmMinor ? <span className="mt-2 block">{t("floor.totalPrice")}: {money(BigInt(unit.areaSqm) * BigInt(unit.pricePerSqmMinor))}</span> : null}
              </button><CompareButton id={unit.id} /></div>;
            })}
          </div>
          {projectMode && visibleUnits.length === 0 ? <p className="mt-5 text-sm text-ink-secondary">{t("communities.noResults")}</p> : null}
          {chosen ? <p className="mt-6 text-sm text-ink-secondary">{chosen.unitType ? <span>{chosen.unitType} · </span> : null}{chosen.bedrooms !== null ? <span>{lang === "en" ? "Bedrooms" : lang === "fa" ? "اتاق خواب" : "د خوب خونې"}: {chosen.bedrooms} · </span> : null}{chosen.bathrooms !== null ? <span>{lang === "en" ? "Bathrooms" : lang === "fa" ? "حمام و تشناب" : "تشنابونه"}: {chosen.bathrooms}</span> : null}</p> : null}
          {chosen?.description?.[lang] ? <p className="mt-6 text-sm leading-7 text-ink-secondary">{chosen.description[lang]}</p> : null}
          {chosen?.media?.length ? <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">{chosen.media.map((item, index) => { const src = safeImageSrc(item.url); return src ? <a key={`${item.url}-${index}`} href={src} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border border-card-border"><Image src={src} alt={item.alt[lang] || `${chosen.code} ${item.kind}`} width={640} height={400} unoptimized className="h-48 w-full object-cover" /><span className="block p-2 text-xs">{item.kind === "plan" ? (lang === "en" ? "Floor plan" : lang === "fa" ? "پلان واحد" : "د واحد پلان") : (lang === "en" ? "Image" : lang === "fa" ? "تصویر" : "انځور")}</span></a> : null; })}</div> : null}
          {projectMode && chosen && onInquire ? <button type="button" onClick={() => onInquire({ id: chosen.id, code: chosen.code })} className="mt-5 border border-sage-brand px-4 py-3 text-sm font-bold text-sage-brand">{lang === "en" ? "Ask about this unit" : lang === "fa" ? "درخواست معلومات این واحد" : "د دې واحد په اړه پوښتنه"}</button> : null}
          {!chosen ? <p className="mt-6 text-sm text-ink-secondary">{labels.select}</p> : chosen.status !== "available" ? <p className="mt-6 text-sm text-ink-secondary">{labels[chosen.status === "reserved" || chosen.status === "sold" || chosen.status === "unavailable" ? chosen.status : "unknown"]}</p> : total === null ? <p className="mt-6 text-sm text-ink-secondary">{labels.noPrice}</p> : <div className="mt-6 rounded-2xl bg-panel p-5">
            <p className="text-sm text-ink-secondary">{labels.estimate}</p>
            <p className="mt-2 text-lg font-bold">{t("floor.totalPrice")}: {money(total)}</p>
            <label className="mt-5 block text-sm">{t("floor.downPayment")}: {selectedDown}%<input className="mt-2 block w-full" type="range" min={installments.minDownPercent} max={installments.maxDownPercent} step="1" value={selectedDown} onChange={event => setDownPct(Number(event.target.value))} /></label>
            <label className="mt-5 block text-sm">{t("floor.duration")}: {selectedMonths} {t("floor.months")}<input className="mt-2 block w-full" type="range" min={installments.minMonths} max={installments.maxMonths} step="1" value={selectedMonths} onChange={event => setMonths(Number(event.target.value))} /></label>
            <dl className="mt-5 space-y-2 text-sm"><div className="flex justify-between"><dt>{t("floor.downPayment")}</dt><dd>{money(down!)}</dd></div><div className="flex justify-between"><dt>{labels.remainder}</dt><dd>{money(remaining!)}</dd></div><div className="flex justify-between font-bold"><dt>{t("floor.monthly")} · 0%</dt><dd>{money(monthly!)}</dd></div></dl>
            <p className="mt-4 text-xs text-ink-muted">{labels.note}</p>
          </div>}
        </>}
      </div>
    </div>
  </section>;
}
