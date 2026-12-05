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

export interface InstallmentPolicy { minDownPercent: number; maxDownPercent: number; minMonths: number; maxMonths: number; }

export interface PublicSettings {
  company: CompanySettings;
  localization: LocalizationSettings;
  currency: CurrencySettings;
  installments: InstallmentPolicy;
}

/** Safe built-in business defaults. Administrator settings override these. */
export const DEFAULT_SETTINGS: PublicSettings = {
  company: {
    companyName: "Kabul Plaza Construction & Development",
    phone: "+93 78 222 2279",
    whatsapp: "+93 78 222 2279",
    email: "info@kabulplaza.com",
    address: "Kabul Plaza, No. 4, 2nd Ansari Street, Kabul, Afghanistan",
  },
  localization: {
    defaultLocale: "fa",
    enabledLocales: ["fa", "en", "ps"],
  },
  installments: { minDownPercent: 25, maxDownPercent: 80, minMonths: 6, maxMonths: 36 },
  currency: {
    currency: "USD",
    currencyDisplay: "symbol",
    usdToAfnRate: null,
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

export function safeInstallmentPolicy(value: unknown): InstallmentPolicy {
  if (!value || typeof value !== "object") return DEFAULT_SETTINGS.installments;
  const policy = value as Partial<InstallmentPolicy>;
  if ([policy.minDownPercent, policy.maxDownPercent, policy.minMonths, policy.maxMonths].some(v => !Number.isInteger(v)) ||
      policy.minDownPercent! < 25 || policy.maxDownPercent! > 80 || policy.minDownPercent! > policy.maxDownPercent! ||
      policy.minMonths! < 6 || policy.maxMonths! > 36 || policy.minMonths! > policy.maxMonths!) return DEFAULT_SETTINGS.installments;
  return policy as InstallmentPolicy;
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

/**
 * Formats an amount in the administrator-selected display currency.
 * This never converts values; financial records are interpreted in the
 * configured currency and the setting must be fixed before recording sales.
 */
export function formatCurrencyAmount(
  value: number,
  locale: string,
  settings: CurrencySettings,
  fractionDigits = 0,
): string {
  const intlLocale =
    locale === "fa" ? "fa-AF" : locale === "ps" ? "ps-AF" : "en-US";
  try {
    return new Intl.NumberFormat(intlLocale, {
      style: "currency",
      currency: settings.currency,
      currencyDisplay: settings.currencyDisplay,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(value);
  } catch {
    const symbol =
      settings.currency === "AFN" ? "؋" : settings.currency === "EUR" ? "€" : "$";
    return `${symbol}${value.toLocaleString(intlLocale)}`;
  }
}
