"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "./i18n";
import type { HeroCopy } from "./hero-copy";
import {
  DEFAULT_SETTINGS,
  formatCurrencyAmount,
  type CurrencySettings,
  type SlideshowSettings,
} from "./settings-config";

export interface HeroSlide {
  title: string;
  subtitle: string;
  image: string;
  imageAlt?: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface GalleryContentItem {
  image: string;
  imageAlt?: string;
  caption: string;
  category: "exteriors" | "interiors" | "masterplan";
}

export interface PublicContent {
  hero?: { slides: HeroSlide[]; heroCopy?: Partial<HeroCopy> };
  backgrounds?: { about?: string; communities?: string; resources?: string; land?: string; gallery?: string };
  gallery?: { items: GalleryContentItem[]; youtubeUrl?: string };
  company?: {
    title: string;
    body: string;
    highlights: { title: string; value: string }[];
  };
  services?: { items: { title: string; description: string }[] };
  contact?: {
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    hours: string;
  };
  social?: { items: { platform: string; url: string }[] };
  faq?: { items: { question: string; answer: string }[] };
}

export interface PublicSettings {
  company?: {
    companyName: string;
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
  };
  localization?: {
    defaultLocale: "fa" | "en" | "ps";
    enabledLocales: ("fa" | "en" | "ps")[];
  };
  currency?: CurrencySettings;
  slideshow?: SlideshowSettings;
}

interface SiteContentValue {
  content: PublicContent;
  settings: PublicSettings;
  loaded: boolean;
}

const SiteContentContext = createContext<SiteContentValue>({
  content: {},
  settings: {},
  loaded: false,
});

/**
 * Loads administrator-managed, published CMS rows for the active public
 * language. Static translations remain the visual fallback until data arrives
 * or when the CMS has no entry for that locale.
 */
export function SiteContentProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const [state, setState] = useState<SiteContentValue>({
    content: {},
    settings: {},
    loaded: false,
  });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/public/content?locale=${lang}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as {
          ok?: boolean;
          content?: PublicContent;
          settings?: PublicSettings;
        };
      })
      .then((payload) => {
        if (!payload?.ok) return;
        setState({
          content: payload.content ?? {},
          settings: payload.settings ?? {},
          loaded: true,
        });
      })
      .catch(() => {
        // The public website remains fully usable through its bundled content.
      });
    return () => controller.abort();
  }, [lang]);

  const value = useMemo(() => state, [state]);
  return (
    <SiteContentContext.Provider value={value}>
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}

/** Contact details are localized by content:contact, with business settings as fallback. */
export function useSiteContact() {
  const { content, settings } = useSiteContent();
  const { lang } = useI18n();
  return useMemo(() => {
    const localized = content.contact;
    const company = settings.company;
    return {
      companyName: company?.companyName || "",
      companyBody: content.company?.body || "",
      phone: localized?.phone || company?.phone || "",
      whatsapp: localized?.whatsapp || company?.whatsapp || "",
      email: localized?.email || company?.email || "",
      address: localized?.address || company?.address || "",
      hours: localized?.hours || "",
      currency: settings.currency ?? DEFAULT_SETTINGS.currency,
      formatMoney: (value: number) =>
        formatCurrencyAmount(
          value,
          lang,
          settings.currency ?? DEFAULT_SETTINGS.currency,
        ),
      social: content.social?.items?.filter((item) => item.platform && item.url) ?? [],
      faqs: content.faq?.items?.filter((item) => item.question && item.answer) ?? [],
    };
  }, [content, settings, lang]);
}

export function safeHref(value: string | undefined | null): string | null {
  const href = value?.trim();
  if (!href || href.length > 1000) return null;
  if (href.startsWith("#") || href.startsWith("/")) {
    return href.startsWith("//") ? null : href;
  }
  if (/^https:\/\//i.test(href)) return href;
  if (/^(mailto|tel):/i.test(href)) return href;
  return null;
}

export function safeImageSrc(value: string | undefined | null): string | null {
  const src = value?.trim();
  if (!src || src.length > 1000) return null;
  // Project/hero media is stored locally or in the private upload volume.
  // Restricting CMS image paths avoids unreviewed remote image optimization.
  return src.startsWith("/") && !src.startsWith("//") ? src : null;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}

export function whatsappHref(phone: string, fallback = "+93 70 777 7677"): string {
  const digits = (phone || fallback).replace(/[^0-9]/g, "");
  return `https://wa.me/${digits}`;
}