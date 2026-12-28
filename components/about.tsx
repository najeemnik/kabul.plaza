"use client";

import { SectionBackground } from "./section-background";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, HardHat, ShieldCheck, Timer } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { getCompanyContent } from "@/lib/company-content";
import { Card, Reveal, SectionHeading, buttonClasses } from "./ui";

const standardIcons = [ShieldCheck, Timer, BadgeCheck];

export function About() {
  const { t, ta, lang, dir } = useI18n();
  const company = getCompanyContent(lang);
  const standards = ta<{ title: string; desc: string }[]>("about.standards");
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  return (
    <section id="about" className="kp-section-with-background bg-limestone py-20 md:py-28" aria-labelledby="about-title">
      <SectionBackground section="about" />
      <div className="kp-container">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-6" effect="curtain">
            <div className="relative pb-8 sm:pb-0">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-card-border bg-card shadow-[var(--shadow-soft)]">
                <Image
                  src="/images/gallery-exterior-2.jpg"
                  alt={company.home.eyebrow}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="kp-parallax-media object-cover"
                  data-kp-parallax="0.08"
                />
                <div className="kp-scrim absolute inset-0" aria-hidden />
                <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
                  <p className="flex items-center gap-2 text-sm font-bold text-white">
                    <HardHat className="h-5 w-5" aria-hidden />
                    {standards[0]?.title}
                  </p>
                  <p className="mt-2 max-w-md text-xs leading-6 text-white/85">
                    {standards[0]?.desc}
                  </p>
                </div>
              </div>
              <div className="absolute -bottom-1 end-4 w-48 rounded-3xl border border-card-border bg-card p-5 shadow-[var(--shadow-soft)] sm:end-6 md:-bottom-6 md:-end-6">
                <p className="nums-latin text-4xl font-semibold tracking-[-0.06em] text-sage-brand">
                  {company.home.experience}
                </p>
                <p className="mt-2 text-[11px] leading-5 text-ink-muted">
                  {company.home.experienceLabel}
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-6" delay={100}>
            <SectionHeading
              eyebrow={company.home.eyebrow}
              title={company.home.title}
              titleId="about-title"
            />
            <p className="mt-6 text-sm leading-8 text-ink-secondary md:text-base">
              {company.home.body}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/about" className={buttonClasses("primary", "md")}>
                {company.home.cta}
                <Arrow className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/about?section=services" className={buttonClasses("outline", "md")}>
                {company.home.secondary}
              </Link>
            </div>
          </Reveal>
        </div>

        <div id="engineering" className="mt-20 grid gap-5 md:grid-cols-3" tabIndex={-1}>
          {standards.map((standard, index) => {
            const Icon = standardIcons[index] ?? ShieldCheck;
            return (
              <Reveal key={standard.title} delay={index * 80} effect="zoom">
                <Card className="h-full p-6 transition-transform duration-300 hover:-translate-y-1 md:p-7">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-5 text-base font-bold text-slate-brand">
                    {standard.title}
                  </h3>
                  <p className="mt-2 text-xs leading-7 text-ink-secondary">
                    {standard.desc}
                  </p>
                </Card>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={120}>
          <div className="mt-10 flex flex-col items-start justify-between gap-5 rounded-3xl border border-sage-border bg-sage-tint px-6 py-6 sm:flex-row sm:items-center md:px-8">
            <div>
              <p className="text-sm font-bold text-sage-dark">{company.vision.title}</p>
              <p className="mt-1 max-w-2xl text-xs leading-6 text-ink-secondary">
                {company.vision.body}
              </p>
            </div>
            <Link
              href="/about?section=vision"
              className="inline-flex shrink-0 items-center gap-2 text-xs font-bold text-sage-brand transition-all hover:gap-3"
            >
              {t("about.eyebrow")}
              <Arrow className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}