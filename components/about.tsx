"use client";

import Image from "next/image";
import { HardHat, Quote, ShieldCheck, Timer, BadgeCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useSiteContent } from "@/lib/site-content";
import { Card, Reveal, SectionHeading } from "./ui";

const standardIcons = [ShieldCheck, Timer, BadgeCheck];

export function About() {
  const { t, ta } = useI18n();
  const { content } = useSiteContent();
  const translatedStandards = ta<{ title: string; desc: string }[]>("about.standards");
  const managedServices = (content.services?.items ?? []).filter(
    (item) => item.title || item.description,
  );
  const standards = managedServices.length
    ? managedServices.map((item) => ({
        title: item.title,
        desc: item.description,
      }))
    : translatedStandards;
  const company = content.company;
  const highlights = (company?.highlights ?? []).filter(
    (item) => item.title || item.value,
  );
  const testimonials = ta<{ quote: string; name: string; role: string }[]>(
    "about.testimonials",
  );
  const aboutTitle = company?.title || t("about.title");
  const aboutBody = company?.body || t("about.body");

  return (
    <section id="about" className="bg-limestone py-20 md:py-28" aria-labelledby="about-title" tabIndex={-1}>
      <div className="kp-container">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-6">
            <div className="relative">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-card-border bg-white shadow-[0_30px_80px_-48px_rgba(30,41,59,0.4)]">
                <Image
                  src="/images/gallery-exterior-2.jpg"
                  alt={t("about.eyebrow")}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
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
              <div className="absolute -bottom-6 -end-3 hidden w-44 rounded-3xl border border-card-border bg-white p-5 shadow-[0_20px_50px_-28px_rgba(30,41,59,0.4)] sm:block md:-end-6">
                <p className="nums-latin text-3xl font-bold text-sage-brand">18+</p>
                <p className="mt-1 text-[11px] leading-5 text-ink-muted">
                  {t("about.statYears")}
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-6" delay={100}>
            <SectionHeading eyebrow={t("about.eyebrow")} title={aboutTitle} />
            <p className="mt-5 text-sm leading-8 text-ink-secondary md:text-base">
              {aboutBody}
            </p>
            <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-divider py-6">
              {highlights.length ? (
                highlights.slice(0, 3).map((highlight, highlightIndex) => (
                  <div key={`${highlight.title}-${highlightIndex}`}>
                    <dt className="sr-only">{highlight.title}</dt>
                    <dd className="nums-latin text-2xl font-bold text-slate-brand md:text-3xl">
                      {highlight.value}
                    </dd>
                    <dd className="mt-1 text-[10px] leading-5 text-ink-muted md:text-[11px]">
                      {highlight.title}
                    </dd>
                  </div>
                ))
              ) : (
                <>
                  <div>
                    <dt className="sr-only">{t("about.statYears")}</dt>
                    <dd className="nums-latin text-2xl font-bold text-slate-brand md:text-3xl">
                      18+
                    </dd>
                    <dd className="mt-1 text-[10px] leading-5 text-ink-muted md:text-[11px]">
                      {t("about.statYears")}
                    </dd>
                  </div>
                  <div>
                    <dt className="sr-only">{t("about.statFamilies")}</dt>
                    <dd className="nums-latin text-2xl font-bold text-slate-brand md:text-3xl">
                      640
                    </dd>
                    <dd className="mt-1 text-[10px] leading-5 text-ink-muted md:text-[11px]">
                      {t("about.statFamilies")}
                    </dd>
                  </div>
                  <div>
                    <dt className="sr-only">{t("about.statEngineers")}</dt>
                    <dd className="nums-latin text-2xl font-bold text-slate-brand md:text-3xl">
                      45
                    </dd>
                    <dd className="mt-1 text-[10px] leading-5 text-ink-muted md:text-[11px]">
                      {t("about.statEngineers")}
                    </dd>
                  </div>
                </>
              )}
            </dl>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-sage-border bg-sage-tint px-4 py-2 text-[11px] font-bold text-sage-dark">
              <ShieldCheck className="h-4 w-4" aria-hidden />
              {t("topbar.trust")}
            </p>
          </Reveal>
        </div>

        <div id="engineering" className="mt-16 grid gap-5 md:grid-cols-3" tabIndex={-1}>
          {standards.map((standard, index) => {
            const Icon = standardIcons[index] ?? ShieldCheck;
            return (
              <Reveal key={standard.title} delay={index * 80}>
                <Card className="h-full p-6 md:p-7">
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

        <div id="testimonials" className="mt-20" tabIndex={-1}>
          <Reveal>
            <SectionHeading
              eyebrow={t("about.testimonialsEyebrow")}
              title={t("about.testimonialsTitle")}
              align="center"
            />
          </Reveal>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {testimonials.map((testimonial, index) => (
              <Reveal key={testimonial.name} delay={index * 80}>
                <Card className="flex h-full flex-col p-6 md:p-7">
                  <Quote className="h-7 w-7 text-sage-border" aria-hidden />
                  <blockquote className="mt-4 flex-1 text-sm leading-8 text-ink-secondary">
                    “{testimonial.quote}”
                  </blockquote>
                  <footer className="mt-6 border-t border-divider pt-4">
                    <p className="text-xs font-bold text-slate-brand">
                      {testimonial.name}
                    </p>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      {testimonial.role}
                    </p>
                  </footer>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}