"use client";
import Link from "next/link";
import { ArrowUpRight, Building2, Compass, MessageCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { useSiteContent } from "@/lib/site-content";
import { homeCopy } from "@/lib/home-copy";

export function About() {
  const { lang } = useI18n(); const c = homeCopy[lang]; const { content } = useSiteContent(); const { openLand, openResource, scrollTo } = useUI();
  const company = content.company;
  const highlights = (company?.highlights ?? []).filter(item => item.title && item.value).slice(0, 3);
  const supplied = (content.services?.items ?? []).filter(item => item.title && item.description);
  const services = supplied.length ? supplied.map((item) => ({ title: item.title, desc: item.description, action: () => openResource("contact") })) : [
    { title: c.construction, desc: c.constructionDesc, action: () => openLand("build") },
    { title: c.realEstate, desc: c.realEstateDesc, action: () => scrollTo("communities") },
    { title: c.consultation, desc: c.consultationDesc, action: () => openResource("contact") },
  ];
  const icons = [Building2, Compass, MessageCircle];
  return <section id="about" className="bg-[#eff1ea] py-20 md:py-28" tabIndex={-1} aria-labelledby="about-title"><div className="kp-container">
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-20"><div className="lg:col-span-5"><p className="text-[11px] font-bold tracking-[.18em] text-sage-brand uppercase">02 / {c.aboutEyebrow}</p><h2 id="about-title" className="mt-5 font-display text-4xl leading-tight text-slate-brand md:text-5xl">{company?.title || c.aboutTitle}</h2></div><div className="lg:col-span-7"><p className="max-w-2xl text-base leading-9 text-ink-secondary">{company?.body || c.aboutBody}</p>{highlights.length ? <dl className="mt-8 grid grid-cols-1 gap-5 border-t border-divider pt-7 sm:grid-cols-3">{highlights.map(item => <div key={`${item.title}-${item.value}`}><dt className="text-xs text-ink-secondary">{item.title}</dt><dd className="mt-2 text-xl font-bold text-slate-brand">{item.value}</dd></div>)}</dl> : null}<Link href="/about" className="mt-8 inline-flex items-center gap-2 border-b border-sage-brand pb-1 text-sm font-bold text-sage-brand">{c.aboutLink}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" /></Link></div></div>
    <div id="engineering" tabIndex={-1} className="mt-20 border-t border-[#d0d8d0] pt-10"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-[11px] font-bold tracking-[.18em] text-sage-brand uppercase">03 / {c.services}</p><h3 className="mt-3 font-display text-3xl text-slate-brand">{c.services}</h3></div><p className="max-w-sm text-sm leading-7 text-ink-secondary">{c.servicesIntro}</p></div><div className="mt-8 grid gap-px bg-[#cbd5cd] md:grid-cols-3">{services.map((service, index) => { const Icon = icons[index % icons.length]; return <article key={`${service.title}-${index}`} className="flex min-h-56 flex-col bg-[#eff1ea] p-6 md:p-8"><Icon className="h-7 w-7 text-sage-brand" strokeWidth={1.4} /><h4 className="mt-6 text-lg font-bold text-slate-brand">{service.title}</h4><p className="mt-3 flex-1 text-sm leading-7 text-ink-secondary">{service.desc}</p><button type="button" onClick={service.action} className="mt-6 inline-flex w-fit items-center gap-2 text-xs font-bold text-sage-brand">{c.learn}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" /></button></article>; })}</div></div>
  </div></section>;
}
