"use client";

import {
  ArrowUp,
  ArrowUpRight,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import {
  safeHref,
  telHref,
  useSiteContact,
  whatsappHref,
} from "@/lib/site-content";
import {
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  YouTubeIcon,
} from "./social-icons";
import { Monogram } from "./ui";

const SOCIAL_DEFAULTS = [
  {
    platform: "Facebook",
    url: "https://www.facebook.com/kabul.plazaa",
    Icon: FacebookIcon,
  },
  {
    platform: "Instagram",
    url: "https://www.instagram.com/",
    Icon: InstagramIcon,
  },
  {
    platform: "TikTok",
    url: "https://www.tiktok.com/",
    Icon: TikTokIcon,
  },
  {
    platform: "YouTube",
    url: "https://www.youtube.com/",
    Icon: YouTubeIcon,
  },
];

export function Footer() {
  const { t, lang } = useI18n();
  const { scrollTo, openLand, openResource } = useUI();
  const contact = useSiteContact();
  const phone = contact.phone || t("topbar.phone");
  const email = contact.email || "info@kabul-plaza.com";
  const address = contact.address || t("footer.address");
  const hours = contact.hours || t("topbar.hours");

  const exploreLinks = [
    { label: t("nav.ourStory"), href: "/about" },
    { label: t("nav.communities"), action: () => scrollTo("communities") },
    { label: t("nav.gallery"), action: () => scrollTo("gallery") },
    { label: t("nav.resources"), action: () => openResource("realtor") },
    { label: t("nav.contact"), action: () => openResource("contact") },
  ];
  const programLinks = [
    { label: t("nav.weBuy"), action: () => openLand("buy") },
    { label: t("nav.weBuild"), action: () => openLand("build") },
    { label: t("nav.homeowner"), action: () => openResource("warranty") },
    { label: t("nav.realtor"), action: () => openResource("realtor") },
  ];
  const configuredSocial = contact.social;
  const socialLinks = SOCIAL_DEFAULTS.map((item) => {
    const match = configuredSocial.find(
      (entry) => entry.platform.toLowerCase().includes(item.platform.toLowerCase()),
    );
    return { ...item, url: safeHref(match?.url) ?? item.url };
  });
  const extraSocial = configuredSocial.filter(
    (entry) =>
      !SOCIAL_DEFAULTS.some((item) =>
        entry.platform.toLowerCase().includes(item.platform.toLowerCase()),
      ) && safeHref(entry.url),
  );

  return (
    <footer className="border-t border-divider bg-footer">
      <div className="kp-container py-12 md:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="sm:col-span-2 lg:col-span-4">
            <div className="flex items-center gap-3">
              <Monogram className="h-12 w-12" />
              <div>
                <p className="font-display text-lg text-slate-brand">
                  {lang === "en" ? "Kabul Plaza" : "کابل پلازا"}
                </p>
                <p className="mt-0.5 text-[9px] font-semibold tracking-[0.22em] text-ink-secondary">
                  {t("footer.slogan")}
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-md text-xs leading-7 text-ink-secondary">
              {contact.companyBody || t("footer.about")}
            </p>
            <div className="mt-6">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
                {t("footer.follow")}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {socialLinks.map(({ platform, url, Icon }) => (
                  <a
                    key={platform}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={platform}
                    title={platform}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-card-border bg-white text-ink-secondary shadow-sm transition-all duration-500 hover:-translate-y-0.5 hover:border-sage-brand hover:text-sage-brand"
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </a>
                ))}
                {extraSocial.map((item) => (
                  <a
                    key={`${item.platform}-${item.url}`}
                    href={safeHref(item.url) ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center rounded-full border border-card-border bg-white px-3.5 text-[11px] font-bold text-ink-secondary transition-colors hover:border-sage-brand hover:text-sage-brand"
                  >
                    {item.platform}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <nav className="lg:col-span-2" aria-label={t("footer.quickLinks")}>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-secondary">
              {t("footer.quickLinks")}
            </h2>
            <ul className="mt-5 space-y-3">
              {exploreLinks.map((link) => (
                <li key={link.label}>
                  {"href" in link && link.href ? (
                    <Link
                      href={link.href}
                      className="text-start text-xs font-medium text-ink-secondary transition-colors hover:text-sage-brand"
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={link.action}
                      className="text-start text-xs font-medium text-ink-secondary transition-colors hover:text-sage-brand"
                    >
                      {link.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <nav className="lg:col-span-3" aria-label={t("footer.programs")}>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-secondary">
              {t("footer.programs")}
            </h2>
            <ul className="mt-5 space-y-3">
              {programLinks.map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={link.action}
                    className="group flex items-start gap-1.5 text-start text-xs font-medium leading-6 text-ink-secondary transition-colors hover:text-sage-brand"
                  >
                    {link.label}
                    <ArrowUpRight className="mt-1 h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 rtl:-scale-x-100" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-secondary">
              {t("footer.contact")}
            </h2>
            <address className="mt-5 space-y-4 not-italic">
              <p className="flex items-start gap-3 text-xs leading-7 text-ink-secondary">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-sage-brand" aria-hidden />
                <span>{address}</span>
              </p>
              <p className="flex items-center gap-3 text-xs text-ink-secondary">
                <Phone className="h-4 w-4 shrink-0 text-sage-brand" aria-hidden />
                <a href={telHref(phone)} dir="ltr" className="hover:text-sage-brand">
                  {phone}
                </a>
              </p>
              <p className="flex items-center gap-3 text-xs text-ink-secondary">
                <Mail className="h-4 w-4 shrink-0 text-sage-brand" aria-hidden />
                <a href={`mailto:${email}`} className="break-all hover:text-sage-brand">
                  {email}
                </a>
              </p>
              <p className="border-t border-divider pt-4 text-[11px] leading-6 text-ink-secondary">
                {hours}
              </p>
            </address>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-divider pt-6 text-[11px] text-ink-secondary sm:flex-row sm:items-center sm:justify-between">
          <p>
            © 2026 {t("footer.rights")}{" "}
            {lang === "en" ? "Kabul Plaza" : "کابل پلازا"}
          </p>
          <p className="sm:text-center">{t("footer.built")}</p>
          <button
            type="button"
            onClick={() => scrollTo("hero")}
            className="inline-flex w-fit items-center gap-2 rounded-full border border-card-border bg-white px-4 py-2 font-semibold text-slate-brand transition-colors hover:border-sage-brand"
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
    <div
      role="region"
      aria-label={t("floor.whatsapp")}
      className="fixed bottom-5 end-5 z-40"
    >
      <a
        href={whatsappHref(contact.whatsapp || contact.phone)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("floor.whatsapp")}
        className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-sage-brand text-white shadow-[0_16px_40px_-12px_rgba(46,90,80,0.6)] transition-all duration-300 hover:-translate-y-1 hover:bg-sage-hover focus-visible:outline-2"
      >
        <MessageCircle className="h-6 w-6" aria-hidden />
      </a>
    </div>
  );
}
