"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Check,
  Handshake,
  HeartHandshake,
  Landmark,
  Leaf,
  Lightbulb,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { getCompanyContent } from "@/lib/company-content";
import { telHref, useSiteContact } from "@/lib/site-content";
import { Reveal, SectionHeading, buttonClasses, cn } from "./ui";

const goalIcons = [TrendingUp, Building2, Handshake, Landmark];
const valueIcons = [ShieldCheck, BadgeCheck, HeartHandshake, Lightbulb, Leaf];

export function CompanyAbout() {
  const { lang, dir } = useI18n();
  const company = getCompanyContent(lang);
  const contact = useSiteContact();
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  const phone = contact.phone || "+93 70 777 7677";

  return (
    <>
      <section id="company-top" className="relative isolate overflow-hidden bg-[#101522] text-white">
        <Image
          src="/images/hero-tower.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover object-center"
        />
        <div
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,13,25,0.9)_0%,rgba(8,13,25,0.72)_52%,rgba(8,13,25,0.35)_100%),linear-gradient(0deg,rgba(8,13,25,0.75),rgba(8,13,25,0.18))]"
          aria-hidden
        />
        <div className="kp-container flex min-h-[520px] flex-col justify-end pb-14 pt-28 md:min-h-[610px] md:pb-20">
          <Reveal>
            <p className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#e8c97f]">
              <span className="h-px w-9 bg-[#e8c97f]" aria-hidden />
              {company.hero.eyebrow}
            </p>
            <h1 className="mt-5 max-w-4xl font-display text-[clamp(2.7rem,6vw,5.6rem)] font-medium leading-[1.02] tracking-[-0.06em]">
              {company.hero.title}
            </h1>
            <p className="mt-6 max-w-2xl text-sm leading-8 text-white/80 md:text-base">
              {company.hero.body}
            </p>
          </Reveal>
        </div>
      </section>

      <section id="story" className="py-20 md:py-28" aria-labelledby="company-overview-title">
        <div className="kp-container grid gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-5">
            <SectionHeading
              eyebrow={company.overview.eyebrow}
              title={company.overview.title}
              titleId="company-overview-title"
            />
            <div className="mt-9 border-s-2 border-sage-brand ps-6">
              <p className="nums-latin text-6xl font-semibold tracking-[-0.07em] text-slate-brand md:text-7xl">
                {company.overview.stat}
              </p>
              <p className="mt-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                {company.overview.statLabel}
              </p>
            </div>
          </Reveal>
          <div className="lg:col-span-7">
            <div className="space-y-6">
              {company.overview.paragraphs.map((paragraph, index) => (
                <Reveal key={paragraph} delay={index * 90}>
                  <p className="text-base leading-9 text-ink-secondary md:text-lg">
                    {paragraph}
                  </p>
                </Reveal>
              ))}
            </div>
            <Reveal delay={180}>
              <div className="mt-9 rounded-3xl border border-card-border bg-card p-6 shadow-[var(--shadow-soft)] md:p-8">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                  <Landmark className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-5 text-lg font-bold text-slate-brand">
                  {company.overview.landmarkTitle}
                </h3>
                <p className="mt-2 text-sm leading-7 text-ink-secondary">
                  {company.overview.landmarkBody}
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="bg-limestone py-20 md:py-28" aria-labelledby="company-goals-title">
        <div className="kp-container">
          <Reveal>
            <SectionHeading
              eyebrow={company.goals.eyebrow}
              title={company.goals.title}
              subtitle={company.goals.body}
              titleId="company-goals-title"
            />
          </Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {company.goals.items.map((goal, index) => {
              const Icon = goalIcons[index] ?? TrendingUp;
              return (
                <Reveal key={goal.title} delay={index * 75}>
                  <article className="group h-full rounded-3xl border border-card-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-sage-border hover:shadow-[var(--shadow-soft)] md:p-7">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="nums-latin text-xs font-bold text-ink-muted">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <h3 className="mt-6 text-base font-bold leading-7 text-slate-brand">
                      {goal.title}
                    </h3>
                    <p className="mt-2 text-xs leading-7 text-ink-secondary">
                      {goal.description}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section id="services" className="kp-services-reveal py-20 md:py-28" aria-labelledby="company-services-title">
        <div className="kp-container grid gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-5">
            <div className="lg:sticky lg:top-32">
              <SectionHeading
                eyebrow={company.services.eyebrow}
                title={company.services.title}
                subtitle={company.services.body}
                titleId="company-services-title"
              />
              <Link
href="/?open=contact"
                className={buttonClasses("primary", "md", "mt-8")}
              >
                {company.cta.primary}
                <Arrow className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </Reveal>
          <div className="lg:col-span-7">
            <div className="border-t border-card-border">
              {company.services.items.map((service, index) => (
                <Reveal key={service.title} delay={index * 110}>
                  <article className="group grid grid-cols-[42px_1fr] gap-4 border-b border-card-border py-7 transition-colors hover:bg-limestone sm:grid-cols-[52px_1fr_24px] sm:px-4">
                    <span className="nums-latin pt-1 text-xs font-bold text-gold">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h3 className="text-lg font-bold tracking-[-0.025em] text-slate-brand md:text-xl">
                        {service.title}
                      </h3>
                      <p className="mt-2 text-sm leading-7 text-ink-secondary">
                        {service.description}
                      </p>
                    </div>
                    <ArrowUpRight
                      className="mt-1 hidden h-5 w-5 text-ink-muted transition-all group-hover:-translate-y-1 group-hover:text-sage-brand sm:block"
                      aria-hidden
                    />
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="values" className="bg-limestone py-20 md:py-28" aria-labelledby="company-values-title">
        <div className="kp-container">
          <Reveal>
            <SectionHeading
              eyebrow={company.values.eyebrow}
              title={company.values.title}
              subtitle={company.values.body}
              titleId="company-values-title"
              align="center"
            />
          </Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {company.values.items.map((value, index) => {
              const Icon = valueIcons[index] ?? ShieldCheck;
              return (
                <Reveal
                  key={value.title}
                  delay={index * 65}
                  className={cn(index === 4 && "sm:col-span-2 lg:col-span-1")}
                >
                  <article className="h-full rounded-3xl border border-card-border bg-card p-6 md:p-7">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <h3 className="mt-5 text-base font-bold text-slate-brand">
                      {value.title}
                    </h3>
                    <p className="mt-2 text-xs leading-7 text-ink-secondary">
                      {value.description}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-20 md:py-28" aria-labelledby="company-legacy-title">
        <div className="kp-container grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-6" effect="curtain">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-card-border shadow-[var(--shadow-soft)]">
              <Image
                src="/images/gallery-exterior-1.jpg"
                alt={company.legacy.eyebrow}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="kp-parallax-media object-cover"
                data-kp-parallax="0.07"
              />
              <div className="kp-scrim absolute inset-0" aria-hidden />
              <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
                <p className="text-sm font-bold text-white">{company.overview.statLabel}</p>
                <p className="nums-latin mt-1 text-5xl font-semibold tracking-[-0.06em] text-[#e8c97f]">
                  {company.overview.stat}
                </p>
              </div>
            </div>
          </Reveal>
          <Reveal className="lg:col-span-6" delay={100}>
            <SectionHeading
              eyebrow={company.legacy.eyebrow}
              title={company.legacy.title}
              titleId="company-legacy-title"
            />
            <p className="mt-6 text-sm leading-8 text-ink-secondary md:text-base">
              {company.legacy.body}
            </p>
            <ul className="mt-7 space-y-3">
              {company.legacy.points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm font-semibold text-slate-brand">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage-tint text-sage-brand">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section id="vision" className="relative isolate overflow-hidden bg-[#101522] py-24 text-white md:py-32">
        <Image
          src="/images/hero-masterplan.jpg"
          alt=""
          fill
          sizes="100vw"
          className="-z-20 object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-[#0b1020]/78 backdrop-blur-[2px]" aria-hidden />
        <div className="kp-container">
          <Reveal className="max-w-3xl">
            <p className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#e8c97f]">
              <span className="h-px w-9 bg-[#e8c97f]" aria-hidden />
              {company.vision.eyebrow}
            </p>
            <h2 className="mt-5 font-display text-4xl font-medium leading-[1.1] tracking-[-0.05em] md:text-6xl">
              {company.vision.title}
            </h2>
            <p className="mt-6 max-w-2xl text-sm leading-8 text-white/78 md:text-base">
              {company.vision.body}
            </p>
          </Reveal>
        </div>
      </section>

      <section className="py-20 md:py-24" aria-labelledby="company-contact-title">
        <div className="kp-container">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] border border-sage-border bg-sage-tint px-6 py-10 md:px-12 md:py-12">
              <div
                className="pointer-events-none absolute -end-20 -top-24 h-72 w-72 rounded-full bg-sage-brand/10 blur-3xl"
                aria-hidden
              />
              <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <h2 id="company-contact-title" className="font-display text-3xl font-semibold tracking-[-0.045em] text-slate-brand md:text-4xl">
                    {company.cta.title}
                  </h2>
                  <p className="mt-3 text-sm leading-7 text-ink-secondary">
                    {company.cta.body}
                  </p>
                </div>
                <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
                  <Link href="/?open=contact" className={buttonClasses("primary", "lg", "w-full sm:w-auto")}>
                    {company.cta.primary}
                    <Arrow className="h-4 w-4" aria-hidden />
                  </Link>
                  <a href={telHref(phone)} className={buttonClasses("outline", "lg", "w-full sm:w-auto")} dir="ltr">
                    {phone}
                  </a>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}