"use client";

import { ArrowUp, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import {
  safeHref,
  telHref,
  useSiteContact,
  whatsappHref,
} from "@/lib/site-content";
import { Monogram } from "./ui";

export function Footer() {
  const { t, lang } = useI18n();
  const { scrollTo, openLand, openResource } = useUI();
  const contact = useSiteContact();
  const phone = contact.phone || t("topbar.phone");
  const email = contact.email || "info@kabulplaza.com";
  const address = contact.address || t("footer.address");
  const hours = contact.hours || t("topbar.hours");

  const links = [
    { label: t("nav.about"), action: () => scrollTo("about") },
    { label: t("nav.communities"), action: () => scrollTo("communities") },
    { label: t("nav.areaMap"), action: () => scrollTo("communities") },
    { label: t("nav.weBuy"), action: () => openLand("buy") },
    { label: t("nav.weBuild"), action: () => openLand("build") },
    { label: t("nav.homeowner"), action: () => openResource("warranty") },
    { label: t("nav.realtor"), action: () => openResource("realtor") },
    { label: t("nav.contact"), action: () => openResource("contact") },
  ];

  return (
    <footer className="border-t border-divider bg-footer">
      <div className="kp-container py-14 md:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-3">
              <Monogram />
              <div>
                <p className="font-display text-lg text-slate-brand">
                  {lang === "en" ? "Kabul Plaza" : "کابل پلازا"}
                </p>
                <p className="text-[9px] font-semibold tracking-[0.22em] text-ink-secondary">
                  {t("footer.slogan")}
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-md text-xs leading-7 text-ink-secondary">
              {contact.companyBody || (lang === "en" ? "Kabul Plaza Construction & Development — projects and services in Kabul." : lang === "fa" ? "شرکت ساختمانی و انکشافی کابل پلازا؛ پروژه‌ها و خدمات در کابل." : "کابل پلازا ساختماني او پراختیايي شرکت؛ پروژې او خدمتونه په کابل کې.")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={telHref(phone)}
                className="inline-flex items-center gap-2 rounded-full border border-card-border bg-white px-4 py-2 text-xs font-bold text-slate-brand transition-colors hover:border-sage-brand"
                dir="ltr"
              >
                <Phone className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                {phone}
              </a>
              <a
                href={`mailto:${email}`}
                className="inline-flex items-center gap-2 rounded-full border border-card-border bg-white px-4 py-2 text-xs font-bold text-slate-brand transition-colors hover:border-sage-brand"
              >
                <Mail className="h-3.5 w-3.5 text-sage-brand" aria-hidden />
                {email}
              </a>
            </div>
            {contact.social.length ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {contact.social.map((item, index) => {
                  const href = safeHref(item.url);
                  if (!href) return null;
                  return (
                    <a
                      key={`${item.platform}-${index}`}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-card-border bg-white px-3.5 py-1.5 text-[11px] font-bold text-ink-secondary transition-colors hover:border-sage-brand hover:text-sage-brand"
                    >
                      {item.platform}
                    </a>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-3">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-secondary">
              {t("footer.quickLinks")}
            </h2>
            <ul className="mt-5 space-y-3">
              {links.map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={link.action}
                    className="text-start text-xs font-medium text-ink-secondary transition-colors hover:text-sage-brand"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-4">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-secondary">
              {t("footer.contact")}
            </h2>
            <address className="mt-5 space-y-4 not-italic">
              <p className="flex items-start gap-3 text-xs leading-7 text-ink-secondary">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-sage-brand" aria-hidden />
                {address}
              </p>
              <p className="flex items-center gap-3 text-xs text-ink-secondary">
                <Phone className="h-4 w-4 shrink-0 text-sage-brand" aria-hidden />
                <a href={telHref(phone)} dir="ltr" className="hover:text-sage-brand">
                  {phone}
                </a>
              </p>
              <p className="flex items-center gap-3 text-xs text-ink-secondary">
                <Mail className="h-4 w-4 shrink-0 text-sage-brand" aria-hidden />
                <a
                  href={`mailto:${email}`}
                  className="hover:text-sage-brand"
                >
                  {email}
                </a>
              </p>
              <p className="text-[11px] leading-6 text-ink-secondary">
                {hours}
              </p>
            </address>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-divider pt-7 text-[11px] text-ink-secondary md:flex-row">
          <p>
            © 2026 {t("footer.rights")}{" "}
            {lang === "en" ? "Kabul Plaza" : "کابل پلازا"}
          </p>
          <p>{t("footer.built")}</p>
          <button
            type="button"
            onClick={() => scrollTo("hero")}
            className="inline-flex items-center gap-2 rounded-full border border-card-border bg-white px-4 py-2 font-semibold text-slate-brand transition-colors hover:border-sage-brand"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden />
            {t("common.backToTop")}
          </button>
        </div>
      </div>
    </footer>
  );
}

export function FloatingWhatsApp() {
  const { t } = useI18n();
  const contact = useSiteContact();
  return (
    <a
      href={whatsappHref(contact.whatsapp || contact.phone)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("floor.whatsapp")}
      className="fixed bottom-5 end-5 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-sage-brand text-white shadow-[0_16px_40px_-12px_rgba(46,90,80,0.6)] transition-all duration-300 hover:-translate-y-1 hover:bg-sage-hover focus-visible:outline-2"
    >
      <MessageCircle className="h-6 w-6" aria-hidden />
    </a>
  );
}