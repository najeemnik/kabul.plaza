"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { homeCopy } from "@/lib/home-copy";
import { useSiteContent } from "@/lib/site-content";
import { BrandFull } from "./brand-logo";

export function AboutPage() {
  const { lang, t, languages, setLang } = useI18n(); const c = homeCopy[lang]; const { content } = useSiteContent();
  const highlights = (content.company?.highlights ?? []).filter(item => item.title && item.value);
  return <><header className="border-b border-divider"><div className="kp-container flex min-h-20 flex-wrap items-center justify-between gap-3 py-4"><Link href="/" className="flex items-center gap-3 font-bold text-slate-brand"><BrandFull className="w-[150px]" sizes="150px" /></Link><nav className="flex flex-wrap items-center gap-4"><div className="flex gap-1" role="group" aria-label={t("nav.language")}>{languages.map(item => <button key={item.code} type="button" onClick={() => setLang(item.code)} aria-pressed={lang === item.code} className={`rounded-full px-3 py-1.5 text-xs ${lang === item.code ? "bg-sage-brand text-white" : "text-slate-brand"}`}>{item.label}</button>)}</div><Link href="/" className="text-sm font-semibold text-sage-brand">{c.back}</Link></nav></div></header><main className="flex-1 bg-[#eff1ea] py-20 md:py-28"><div className="kp-container"><p className="text-xs font-bold tracking-[.18em] text-sage-brand uppercase">{c.aboutEyebrow}</p><h1 className="mt-5 max-w-4xl font-display text-4xl leading-tight text-slate-brand md:text-6xl">{content.company?.title || c.aboutTitle}</h1><div className="mt-10 max-w-3xl space-y-6 text-base leading-9 text-ink-secondary"><p>{content.company?.body || c.aboutBody}</p></div>{highlights.length ? <dl className="mt-10 grid gap-5 border-t border-divider pt-7 sm:grid-cols-3">{highlights.map(item => <div key={`${item.title}-${item.value}`}><dt className="text-xs text-ink-secondary">{item.title}</dt><dd className="mt-2 text-2xl font-bold text-slate-brand">{item.value}</dd></div>)}</dl> : null}<div className="mt-10 flex flex-wrap gap-3"><Link href="/#engineering" className="inline-flex min-h-12 items-center gap-2 bg-sage-brand px-6 py-3 text-sm font-bold text-white">{c.services}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" /></Link><Link href="/?contact=1#resources" className="inline-flex min-h-12 items-center border border-sage-brand px-6 py-3 text-sm font-bold text-sage-brand">{c.contact}</Link></div></div></main></>;
}
