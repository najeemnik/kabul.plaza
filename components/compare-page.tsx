"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { comparisonCopy } from "@/lib/compare/copy";
import { estimate } from "@/lib/compare/pricing";
import { parseIds, useCompareIds, writeIds } from "@/lib/compare/selection";
import type { ComparisonUnit } from "@/lib/compare/types";
import { useI18n } from "@/lib/i18n";
import type { CurrencySettings, InstallmentPolicy } from "@/lib/settings-config";
import { BrandFull } from "./brand-logo";

type Data = { units: ComparisonUnit[]; settings: { currency: CurrencySettings; installments: InstallmentPolicy }; checkedAt: string };
function money(amount: bigint, currency: CurrencySettings) {
  const f = new Intl.NumberFormat("en-US", { style: "currency", currency: currency.currency, currencyDisplay: currency.currencyDisplay, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return f.formatToParts(amount / BigInt(100)).map(part => part.type === "fraction" ? String(amount % BigInt(100)).padStart(2, "0") : part.value).join("");
}
export function ComparePage({ sharedIds }: { sharedIds: string | null }) {
  const { lang, languages, setLang } = useI18n(); const c = comparisonCopy[lang]; const ids = useCompareIds(); const key = ids.join(",");
  const [importing, setImporting] = useState(sharedIds !== null); const invalidShare = sharedIds !== null && parseIds(sharedIds).length === 0;
  const [result, setResult] = useState<{ key: string; data: Data | null; failed: boolean } | null>(null);
  const [down, setDown] = useState(40); const [months, setMonths] = useState(18); const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const sequence = useRef(0);
  useEffect(() => { if (sharedIds === null) return; const timer = window.setTimeout(() => { const imported = parseIds(sharedIds); if (imported.length) writeIds(imported); setImporting(false); }, 0); return () => clearTimeout(timer); }, [sharedIds]);
  const load = useCallback(async (signal?: AbortSignal): Promise<boolean> => {
    if (!key) return false;
    const requestId = ++sequence.current;
    try {
      const response = await fetch(`/api/public/compare?ids=${encodeURIComponent(key)}`, { cache: "no-store", signal });
      if (!response.ok) throw new Error("unavailable");
      const data = await response.json() as Data;
      if (requestId !== sequence.current || signal?.aborted) return false;
      setResult({ key, data, failed: false }); return true;
    } catch {
      if (requestId === sequence.current && !signal?.aborted) setResult({ key, data: null, failed: true });
      return false;
    }
  }, [key]);
  useEffect(() => {
    if (importing || !key) return;
    const controller = new AbortController(); const sequenceRef = sequence;
    const initial = window.setTimeout(() => void load(controller.signal), 0);
    const refresh = () => { if (document.visibilityState === "visible") void load(controller.signal); };
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => { controller.abort(); clearTimeout(initial); sequenceRef.current++; window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); clearInterval(interval); };
  }, [importing, key, load]);
  const data = result?.key === key ? result.data : null; const failed = result?.key === key && result.failed;
  const policy = data?.settings.installments;
  const selectedDown = policy ? Math.min(policy.maxDownPercent, Math.max(policy.minDownPercent, down)) : 40;
  const selectedMonths = policy ? Math.min(policy.maxMonths, Math.max(policy.minMonths, months)) : 18;
  const ordered = ids.map(id => ({ id, unit: data?.units.find(unit => unit.id === id) }));
  const totals = ordered.flatMap(({ unit }) => unit?.status === "available" && unit.pricePerSqmMinor && unit.pricePerSqmMinor > 0 ? [BigInt(unit.areaSqm) * BigInt(unit.pricePerSqmMinor)] : []);
  const areas = ordered.flatMap(({ unit }) => unit ? [unit.areaSqm] : []);
  const priceDelta = totals.length > 1 ? totals.reduce((a, b) => a > b ? a : b) - totals.reduce((a, b) => a < b ? a : b) : null;
  const areaDelta = areas.length > 1 ? Math.max(...areas) - Math.min(...areas) : null;
  const sharedUrl = typeof window === "undefined" ? "" : `${window.location.origin}/compare?ids=${encodeURIComponent(key)}&lang=${lang}`;
  const cell = (render: (unit: ComparisonUnit) => ReactNode) => ordered.map(({ id, unit }) => <td key={id} className="border-b border-divider p-4 align-top text-sm leading-6">{unit ? render(unit) : c.missing}</td>);
  const numericPrice = (unit: ComparisonUnit) => unit.status === "available" && unit.pricePerSqmMinor && unit.pricePerSqmMinor > 0 ? BigInt(unit.pricePerSqmMinor) : null;
  const totalFor = (unit: ComparisonUnit) => { const price = numericPrice(unit); return price === null ? null : BigInt(unit.areaSqm) * price; };
  const priceText = (value: bigint | null) => value === null || !data ? c.unavailable : money(value, data.settings.currency);
  const button = "rounded-xl border border-sage-brand px-4 py-2.5 text-sm font-bold text-sage-brand";
  return <><header className="border-b border-divider bg-white print:hidden"><div className="kp-container flex min-h-20 flex-wrap items-center justify-between gap-3 py-3"><Link href="/" className="flex items-center gap-3 font-bold text-slate-brand"><BrandFull className="w-[150px]" sizes="150px" /></Link><div className="flex flex-wrap items-center gap-2">{languages.map(item => <button key={item.code} onClick={() => setLang(item.code)} aria-pressed={item.code === lang} className={`rounded-full px-3 py-2 text-xs ${item.code === lang ? "bg-sage-brand text-white" : "text-slate-brand"}`}>{item.label}</button>)}<Link href="/" className="text-xs font-bold text-sage-brand">{c.close}</Link></div></div></header><main id="main" className="flex-1 bg-[#f4f6f2] py-10 print:bg-white print:py-0"><div className="kp-container"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold tracking-widest text-sage-brand">KABUL PLAZA</p><h1 className="mt-3 font-display text-3xl text-slate-brand md:text-5xl">{c.title} <span className="text-lg">({ids.length}/4)</span></h1><p className="mt-4 max-w-3xl text-sm leading-7 text-ink-secondary">{c.subtitle}</p></div>{ids.length > 0 && <div className="flex flex-wrap gap-2 print:hidden"><button className={button} onClick={() => void load()}>{c.refresh}</button><button className={button} onClick={async () => { try { await navigator.clipboard.writeText(sharedUrl); setCopyState("copied"); } catch { setCopyState("failed"); } }}>{c.share}</button><button className={button} onClick={async () => { if (await load()) window.setTimeout(() => window.print(), 100); }}>{c.print}</button></div>}</div>
    {invalidShare && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{c.failed}</p>}
    {!importing && !ids.length ? <div className="mt-10 grid overflow-hidden rounded-3xl bg-white lg:grid-cols-2"><div className="flex flex-col justify-center p-8"><h2 className="text-xl font-bold text-slate-brand">{c.empty}</h2><p className="mt-3 text-sm leading-7 text-ink-secondary">{c.emptyBody}</p><Link href="/#residence-selector" className="mt-6 w-fit rounded-xl bg-sage-brand px-5 py-3 text-sm font-bold text-white">{c.browse}</Link><p className="mt-8 text-xs text-ink-muted">{c.sample}</p></div><div className="grid grid-cols-2 gap-1 bg-sage-surface"><Image src="/images/samples/apartment-illustration.jpg" alt={c.sample} width={800} height={700} unoptimized className="h-64 w-full object-cover lg:h-full" /><Image src="/images/samples/apartment-exterior-concept.jpg" alt={c.sample} width={800} height={700} unoptimized className="h-64 w-full object-cover lg:h-full" /></div></div> : importing || (!data && !failed) ? <p role="status" className="mt-10">{c.loading}</p> : failed ? <p role="alert" className="mt-10 rounded-xl bg-red-50 p-5 text-red-700">{c.failed} <button className="underline" onClick={() => void load()}>{c.refresh}</button></p> : data && <>
      <p className="mt-7 text-xs leading-6 text-ink-secondary">{c.live} {c.checked}: <span dir="ltr">{new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kabul", dateStyle: "short", timeStyle: "medium" }).format(new Date(data.checkedAt))} · Asia/Kabul</span></p>
      <div className="mt-5 flex flex-wrap gap-5 rounded-xl bg-white p-4 text-sm print:hidden"><label>{c.percent}: {selectedDown}%<input type="range" className="mt-2 block" min={policy!.minDownPercent} max={policy!.maxDownPercent} value={selectedDown} onChange={e => setDown(Number(e.target.value))} /></label><label>{c.months}: {selectedMonths}<input type="range" className="mt-2 block" min={policy!.minMonths} max={policy!.maxMonths} value={selectedMonths} onChange={e => setMonths(Number(e.target.value))} /></label></div><p className="mt-3 text-xs leading-6 text-ink-secondary">{c.estimate} · {selectedDown}% · {selectedMonths} {c.months}</p>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-card-border bg-white print:overflow-visible" tabIndex={0} aria-label={c.title}><table className="w-full min-w-[720px] table-fixed border-collapse print:min-w-0"><thead><tr><th className="w-36 p-4 text-start text-xs text-ink-muted">{c.unit}</th>{ordered.map(({ id, unit }) => <th key={id} className="border-b border-divider p-4 text-start align-top"><div className="break-words text-slate-brand">{unit ? `${unit.project.name[lang]} · ${unit.code}` : c.missing}</div><button type="button" onClick={() => writeIds(ids.filter(item => item !== id))} className="mt-3 text-xs font-bold text-red-700 underline print:hidden">{c.remove}</button></th>)}</tr></thead><tbody>
      {([[c.project, (u: ComparisonUnit) => u.project.name[lang] || c.unavailable], [c.location, (u: ComparisonUnit) => u.project.address[lang] || c.unavailable], [c.unit, (u: ComparisonUnit) => u.code], [c.floor, (u: ComparisonUnit) => u.floor], [c.area, (u: ComparisonUnit) => `${u.areaSqm} m²`], [c.bedrooms, (u: ComparisonUnit) => u.bedrooms ?? c.unavailable], [c.bathrooms, (u: ComparisonUnit) => u.bathrooms ?? c.unavailable], [c.type, (u: ComparisonUnit) => u.unitType || c.unavailable], [c.status, (u: ComparisonUnit) => <strong className={u.status === "available" ? "text-sage-brand" : "text-amber-800"}>{u.status === "available" ? c.available : u.status === "reserved" ? c.reserved : u.status === "sold" ? c.sold : u.status === "unavailable" ? c.unavailableStatus : c.unknown}</strong>], [c.price, (u: ComparisonUnit) => u.status !== "available" ? c.notOffered : priceText(numericPrice(u))], [c.total, (u: ComparisonUnit) => u.status !== "available" ? c.notOffered : priceText(totalFor(u))], [c.down, (u: ComparisonUnit) => { const total = totalFor(u); return u.status !== "available" ? c.notOffered : priceText(total === null ? null : estimate(total, selectedDown, selectedMonths).down); }], [c.monthly, (u: ComparisonUnit) => { const total = totalFor(u); return u.status !== "available" ? c.notOffered : priceText(total === null ? null : estimate(total, selectedDown, selectedMonths).monthly); }], [c.amenities, (u: ComparisonUnit) => u.project.features[lang]?.length ? <ul className="list-inside list-disc">{u.project.features[lang].map((value, index) => <li key={`${value}-${index}`}>{value}</li>)}</ul> : c.unavailable], [c.images, (u: ComparisonUnit) => u.media.length ? <div className="grid gap-2">{u.media.map((item, index) => <a key={`${item.url}-${index}`} href={item.url} target="_blank" rel="noreferrer"><Image src={item.url} alt={item.alt[lang] || (item.kind === "plan" ? c.plan : c.image)} width={240} height={160} unoptimized className="max-h-36 w-full rounded-lg object-contain" /><span className="text-xs text-sage-brand">{item.kind === "plan" ? c.plan : c.image}{item.credit ? ` · ${item.credit}` : ""}</span></a>)}</div> : c.unavailable], [c.detail, (u: ComparisonUnit) => <Link className="font-bold text-sage-brand underline" href={`/projects/${encodeURIComponent(u.project.slug)}?lang=${lang}&unit=${u.id}#residence-selector`}>{c.detail}</Link>]] as [string, (unit: ComparisonUnit) => ReactNode][]).map(([label, render]) => <tr key={label}><th scope="row" className="border-b border-divider bg-sage-surface p-4 text-start align-top text-xs font-semibold">{label}</th>{cell(render)}</tr>)}
      </tbody></table></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><p className="rounded-xl bg-white p-4 text-sm">{c.areaDiff}: <strong>{areaDelta === null ? c.unavailable : `${areaDelta} m²`}</strong></p><p className="rounded-xl bg-white p-4 text-sm">{c.priceDiff}: <strong dir="ltr">{priceText(priceDelta)}</strong></p></div><div className="mt-6 print:hidden"><p className="text-xs text-ink-muted">{c.shared}</p><input value={sharedUrl} readOnly dir="ltr" aria-label={c.share} onFocus={e => e.currentTarget.select()} className="mt-2 w-full rounded-lg border border-card-border bg-white p-3 text-xs" />{copyState !== "idle" && <p role="status" className="mt-2 text-sm">{copyState === "copied" ? c.copied : c.copyFailed}</p>}</div>
    </>}</div></main></>;
}
