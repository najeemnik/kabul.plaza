"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Building2, Coins, Images, Languages, Save, ShieldCheck } from "lucide-react";
import { api, tError } from "@/lib/admin/client";
import { useAdminI18n } from "@/lib/admin/i18n";
import { hasPermission } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";
import {
  Button,
  Card,
  Checkbox,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  Textarea,
} from "./ui";

function SettingsSection({
  title,
  icon,
  children,
  onSave,
  canSave,
  saving,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  onSave: () => void;
  canSave: boolean;
  saving: boolean;
}) {
  const { t } = useAdminI18n();
  return (
    <Card className="p-5 md:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sage-tint text-sage-brand">
            {icon}
          </span>
          <h2 className="text-base font-bold text-slate-brand">{title}</h2>
        </div>
        {canSave ? (
          <Button type="button" variant="outline" size="sm" onClick={onSave} disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        ) : null}
      </div>
      {children}
    </Card>
  );
}

interface Settings {
  company: {
    companyName: string;
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
  };
  localization: {
    defaultLocale: "fa" | "en" | "ps";
    enabledLocales: ("fa" | "en" | "ps")[];
  };
  currency: {
    currency: "USD" | "AFN" | "EUR";
    currencyDisplay: "symbol" | "code" | "name";
    usdToAfnRate: number | null;
  };
  slideshow: {
    heroSeconds: number;
    gallerySeconds: number;
    projectSeconds: number;
  };
}

export function SettingsClient() {
  const { t } = useAdminI18n();
  const { notify, user } = useAdmin();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const canWrite = hasPermission(user.role, "settings:write");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<{ settings: Settings }>("/api/admin/settings");
      setSettings(result.settings);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setLoading(false);
    }
  }, [notify, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save(key: keyof Settings) {
    if (!settings) return;
    setSaving(key);
    try {
      await api("/api/admin/settings", {
        method: "PUT",
        body: { key, value: settings[key] },
      });
      notify(t("common.success"), "success");
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSaving(null);
    }
  }

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings((current) => (current ? { ...current, [key]: value } : current));
  }

  function toggleLocale(locale: "fa" | "en" | "ps") {
    if (!settings) return;
    const enabled = settings.localization.enabledLocales.includes(locale);
    const enabledLocales = enabled
      ? settings.localization.enabledLocales.filter((item) => item !== locale)
      : [...settings.localization.enabledLocales, locale];
    if (enabledLocales.length === 0) return;
    const defaultLocale = enabledLocales.includes(settings.localization.defaultLocale)
      ? settings.localization.defaultLocale
      : enabledLocales[0];
    update("localization", { defaultLocale, enabledLocales });
  }

  if (loading || !settings) return <LoadingBlock label={t("common.loading")} />;

  return (
    <div>
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
      <div className="grid gap-5 xl:grid-cols-2">
        <SettingsSection title={t("settings.company")} icon={<Building2 className="h-5 w-5" />} onSave={() => void save("company")} canSave={canWrite} saving={saving === "company"}>
          <div className="space-y-4">
            <Field label={t("settings.companyName")} required>
              <Input value={settings.company.companyName} maxLength={200} disabled={!canWrite} onChange={(event) => update("company", { ...settings.company, companyName: event.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("common.phone")}>
                <Input value={settings.company.phone} maxLength={40} dir="ltr" disabled={!canWrite} onChange={(event) => update("company", { ...settings.company, phone: event.target.value })} />
              </Field>
              <Field label={t("content.whatsapp")}>
                <Input value={settings.company.whatsapp} maxLength={40} dir="ltr" disabled={!canWrite} onChange={(event) => update("company", { ...settings.company, whatsapp: event.target.value })} />
              </Field>
            </div>
            <Field label={t("common.email")}>
              <Input value={settings.company.email} type="email" maxLength={200} dir="ltr" disabled={!canWrite} onChange={(event) => update("company", { ...settings.company, email: event.target.value })} />
            </Field>
            <Field label={t("common.address")}>
              <Textarea value={settings.company.address} maxLength={500} disabled={!canWrite} onChange={(event) => update("company", { ...settings.company, address: event.target.value })} />
            </Field>
          </div>
        </SettingsSection>

        <div className="space-y-5">
          <SettingsSection title={t("settings.localization")} icon={<Languages className="h-5 w-5" />} onSave={() => void save("localization")} canSave={canWrite} saving={saving === "localization"}>
            <div className="space-y-5">
              <Field label={t("settings.defaultLanguage")}>
                <Select value={settings.localization.defaultLocale} disabled={!canWrite} onChange={(event) => update("localization", { ...settings.localization, defaultLocale: event.target.value as Settings["localization"]["defaultLocale"] })}>
                  {settings.localization.enabledLocales.map((locale) => (
                    <option key={locale} value={locale}>{locale === "fa" ? "دری" : locale === "ps" ? "پښتو" : "English"}</option>
                  ))}
                </Select>
              </Field>
              <div>
                <p className="mb-2 text-xs font-semibold text-ink-secondary">{t("settings.enabledLanguages")}</p>
                <div className="flex flex-wrap gap-4">
                  {(["fa", "en", "ps"] as const).map((locale) => (
                    <Checkbox
                      key={locale}
                      label={locale === "fa" ? "دری" : locale === "ps" ? "پښتو" : "English"}
                      checked={settings.localization.enabledLocales.includes(locale)}
                      disabled={!canWrite}
                      onChange={() => toggleLocale(locale)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </SettingsSection>

          <SettingsSection title={t("settings.currency")} icon={<Coins className="h-5 w-5" />} onSave={() => void save("currency")} canSave={canWrite} saving={saving === "currency"}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("settings.currencyCode")}>
                <Select value={settings.currency.currency} disabled={!canWrite} onChange={(event) => update("currency", { ...settings.currency, currency: event.target.value as Settings["currency"]["currency"] })}>
                  <option value="USD">USD</option>
                  <option value="AFN">AFN</option>
                  <option value="EUR">EUR</option>
                </Select>
              </Field>
              <Field label={t("settings.currencyDisplay")}>
                <Select value={settings.currency.currencyDisplay} disabled={!canWrite} onChange={(event) => update("currency", { ...settings.currency, currencyDisplay: event.target.value as Settings["currency"]["currencyDisplay"] })}>
                  <option value="symbol">{t("settings.symbol")}</option>
                  <option value="code">{t("settings.code")}</option>
                  <option value="name">{t("settings.currencyName")}</option>
                </Select>
              </Field>
              <div className="sm:col-span-2">
                <Field label={t("settings.exchangeRate")}>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    dir="ltr"
                    disabled={!canWrite}
                    value={settings.currency.usdToAfnRate ?? ""}
                    onChange={(event) => update("currency", { ...settings.currency, usdToAfnRate: event.target.value === "" ? null : Number(event.target.value) })}
                  />
                </Field>
              </div>
            </div>
          </SettingsSection>
        </div>
      </div>

      <div className="mt-5">
        <SettingsSection
          title={t("settings.slideshow")}
          icon={<Images className="h-5 w-5" />}
          onSave={() => void save("slideshow")}
          canSave={canWrite}
          saving={saving === "slideshow"}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("settings.heroInterval")}>
              <Input
                type="number"
                min={2}
                max={30}
                step={0.1}
                dir="ltr"
                disabled={!canWrite}
                value={settings.slideshow.heroSeconds}
                onChange={(event) =>
                  update("slideshow", {
                    ...settings.slideshow,
                    heroSeconds: Number(event.target.value),
                  })
                }
              />
            </Field>
            <Field label={t("settings.galleryInterval")}>
              <Input
                type="number"
                min={2}
                max={30}
                step={0.1}
                dir="ltr"
                disabled={!canWrite}
                value={settings.slideshow.gallerySeconds}
                onChange={(event) =>
                  update("slideshow", {
                    ...settings.slideshow,
                    gallerySeconds: Number(event.target.value),
                  })
                }
              />
            </Field>
            <Field label={t("settings.projectInterval")}>
              <Input
                type="number"
                min={2}
                max={30}
                step={0.1}
                dir="ltr"
                disabled={!canWrite}
                value={settings.slideshow.projectSeconds}
                onChange={(event) =>
                  update("slideshow", {
                    ...settings.slideshow,
                    projectSeconds: Number(event.target.value),
                  })
                }
              />
            </Field>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-ink-muted">
            {t("settings.slideshowHint")}
          </p>
        </SettingsSection>
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-card-border bg-panel p-4 text-xs leading-6 text-ink-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage-brand" aria-hidden />
        <p>{t("settings.securityNote")}</p>
      </div>
    </div>
  );
}