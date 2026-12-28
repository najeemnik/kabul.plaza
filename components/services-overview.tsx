"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Building2, ClipboardCheck, Home } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { getCompanyContent } from "@/lib/company-content";
import { Reveal, SectionHeading, buttonClasses } from "./ui";

const icons = [Home, Building2, ClipboardCheck];

export function ServicesOverview() {
  const { lang, dir } = useI18n();
  const company = getCompanyContent(lang);
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  return (
    <section className="kp-services-reveal bg-canvas py-20 md:py-28" aria-labelledby="services-overview-title">
      <div className="kp-container">
        <Reveal>
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              eyebrow={company.services.eyebrow}
              title={company.services.title}
              subtitle={company.services.body}
              titleId="services-overview-title"
            />
            <Link href="/about?section=services" className={buttonClasses("outline", "md", "shrink-0")}>
              {company.home.secondary}
              <Arrow className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </Reveal>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {company.services.items.slice(0, 3).map((service, index) => {
            const Icon = icons[index] ?? Building2;
            return (
              <Reveal key={service.title} delay={index * 120} effect="rise">
                <article className="group h-full rounded-3xl border border-card-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-sage-border hover:shadow-[var(--shadow-soft)] md:p-7">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="nums-latin text-xs font-bold text-ink-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-6 text-lg font-bold tracking-[-0.025em] text-slate-brand">
                    {service.title}
                  </h3>
                  <p className="mt-3 text-xs leading-7 text-ink-secondary">
                    {service.description}
                  </p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}