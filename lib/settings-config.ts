import type { Lang } from "./db/schema";

export interface CompanySettings {
  companyName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
}

export interface LocalizationSettings {
  defaultLocale: Lang;
  enabledLocales: Lang[];
}

export interface CurrencySettings {
  currency: "USD" | "AFN" | "EUR";
  currencyDisplay: "symbol" | "code" | "name";
  usdToAfnRate: number | null;
}

export interface SlideshowSettings {
  /** Homepage hero interval, in seconds. */
  heroSeconds: number;
  /** Main gallery interval, in seconds. */
  gallerySeconds: number;
  /** Community card interval, in seconds. */
  projectSeconds: number;
}

export interface PublicSettings {
  company: CompanySettings;
  localization: LocalizationSettings;
  currency: CurrencySettings;
  slideshow: SlideshowSettings;
}

/** Safe built-in business defaults. Administrator settings override these. */
export const DEFAULT_SETTINGS: PublicSettings = {
  company: {
    companyName: "Kabul Plaza Construction & Development",
    phone: "+93 70 777 7677",
    whatsapp: "+93 70 777 7677",
    email: "info@kabul-plaza.com",
    address: "Kabul Plaza, No. 4, 2nd Ansari Street, Kabul, Afghanistan",
  },
  localization: {
    defaultLocale: "en",
    enabledLocales: ["fa", "en", "ps"],
  },
  currency: {
    currency: "USD",
    currencyDisplay: "symbol",
    usdToAfnRate: null,
  },
  slideshow: {
    heroSeconds: 6.5,
    gallerySeconds: 5.2,
    projectSeconds: 4.2,
  },
};

export function safeLocalization(value: unknown): LocalizationSettings {
  if (!value || typeof value !== "object") return DEFAULT_SETTINGS.localization;
  const record = value as Record<string, unknown>;
  const allowed: Lang[] = ["fa", "en", "ps"];
  const enabled = Array.isArray(record.enabledLocales)
    ? [...new Set(record.enabledLocales.filter((item): item is Lang => allowed.includes(item as Lang)))]
    : [];
  if (enabled.length === 0) return DEFAULT_SETTINGS.localization;
  const requested = record.defaultLocale;
  const fallback = enabled[0];
  const defaultLocale = allowed.includes(requested as Lang) && enabled.includes(requested as Lang)
    ? (requested as Lang)
    : fallback;
  return { defaultLocale, enabledLocales: enabled };
}

export function safeCurrency(value: unknown): CurrencySettings {
  if (!value || typeof value !== "object") return DEFAULT_SETTINGS.currency;
  const record = value as Record<string, unknown>;
  const currency = ["USD", "AFN", "EUR"].includes(String(record.currency))
    ? (record.currency as CurrencySettings["currency"])
    : "USD";
  const currencyDisplay = ["symbol", "code", "name"].includes(String(record.currencyDisplay))
    ? (record.currencyDisplay as CurrencySettings["currencyDisplay"])
    : "code";
  const rawRate = Number(record.usdToAfnRate);
  return {
    currency,
    currencyDisplay,
    usdToAfnRate:
      record.usdToAfnRate !== null && Number.isFinite(rawRate) && rawRate > 0
        ? rawRate
        : null,
  };
}

export function safeSlideshow(value: unknown): SlideshowSettings {
  const fallback = DEFAULT_SETTINGS.slideshow;
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const seconds = (input: unknown, defaultValue: number) => {
    const parsed = Number(input);
    if (!Number.isFinite(parsed)) return defaultValue;
    return Math.min(30, Math.max(2, Math.round(parsed * 10) / 10));
  };
  return {
    heroSeconds: seconds(record.heroSeconds, fallback.heroSeconds),
    gallerySeconds: seconds(record.gallerySeconds, fallback.gallerySeconds),
    projectSeconds: seconds(record.projectSeconds, fallback.projectSeconds),
  };
}

/**
 * Formats an amount in the administrator-selected display currency.
 * This never converts values; financial records are interpreted in the
 * configured currency and the setting must be fixed before recording sales.
 */
export function formatCurrencyAmount(
  value: number,
  locale: string,
  settings: CurrencySettings,
): string {
  const intlLocale =
    locale === "fa" ? "fa-AF" : locale === "ps" ? "ps-AF" : "en-US";
  try {
    return new Intl.NumberFormat(intlLocale, {
      style: "currency",
      currency: settings.currency,
      currencyDisplay: settings.currencyDisplay,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    const symbol =
      settings.currency === "AFN" ? "؋" : settings.currency === "EUR" ? "€" : "$";
    return `${symbol}${value.toLocaleString(intlLocale)}`;
  }
}
