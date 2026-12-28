"use client";

import type { AdminLocale } from "@/lib/admin/i18n";
import { Field, Input, Textarea, cn } from "./ui";

const LOCALES: { code: AdminLocale; label: string }[] = [
  { code: "fa", label: "دری" },
  { code: "en", label: "English" },
  { code: "ps", label: "پښتو" },
];

export function LocaleTabs({
  value,
  onChange,
}: {
  value: AdminLocale;
  onChange: (locale: AdminLocale) => void;
}) {
  return (
    <div className="inline-flex rounded-full border border-card-border bg-panel p-0.5" role="tablist">
      {LOCALES.map((locale) => (
        <button
          key={locale.code}
          type="button"
          role="tab"
          aria-selected={value === locale.code}
          onClick={() => onChange(locale.code)}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
            value === locale.code
              ? "bg-slate-brand text-white"
              : "text-ink-muted hover:text-slate-brand",
          )}
        >
          {locale.label}
        </button>
      ))}
    </div>
  );
}

export type LocalizedValue = { fa: string; en: string; ps: string };

export function LocalizedField({
  label,
  locale,
  value,
  onChange,
  multiline = false,
  required = false,
  maxLength,
  rows = 4,
}: {
  label: string;
  locale: AdminLocale;
  value: LocalizedValue;
  onChange: (value: LocalizedValue) => void;
  multiline?: boolean;
  required?: boolean;
  maxLength?: number;
  rows?: number;
}) {
  const current = value[locale] ?? "";
  const update = (next: string) => onChange({ ...value, [locale]: next });
  return (
    <Field label={`${label} · ${locale.toUpperCase()}`} required={required}>
      {multiline ? (
        <Textarea
          value={current}
          maxLength={maxLength}
          rows={rows}
          onChange={(event) => update(event.target.value)}
          dir={locale === "en" ? "ltr" : "rtl"}
        />
      ) : (
        <Input
          value={current}
          maxLength={maxLength}
          onChange={(event) => update(event.target.value)}
          dir={locale === "en" ? "ltr" : "rtl"}
        />
      )}
    </Field>
  );
}