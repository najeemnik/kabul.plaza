"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Mail, Save, ShieldCheck, UserRound } from "lucide-react";
import { api, formatAdminDate, tError } from "@/lib/admin/client";
import { adminRoleLabel, useAdminI18n } from "@/lib/admin/i18n";
import { useAdmin } from "./admin-provider";
import { Button, Card, Field, Input, LoadingBlock, PageHeader } from "./ui";

interface Profile {
  id: number;
  email: string;
  name: string;
  role: string;
  lastLoginAt: string | null;
  passwordChangedAt: string | null;
}

export function ProfileClient({ embedded = false }: { embedded?: boolean }) {
  const { t, locale } = useAdminI18n();
  const { notify } = useAdmin();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [changing, setChanging] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<{ profile: Profile }>("/api/admin/profile");
      setProfile(result.profile);
      setName(result.profile.name);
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

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await api("/api/admin/profile", { method: "PATCH", body: { name } });
      setProfile((current) => (current ? { ...current, name } : current));
      notify(t("profile.saved"), "success");
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    if (passwords.next !== passwords.confirm) {
      notify(t("settings.passwordMismatch"), "error");
      return;
    }
    setChanging(true);
    try {
      await api("/api/admin/auth/change-password", {
        method: "POST",
        body: { currentPassword: passwords.current, newPassword: passwords.next },
      });
      setPasswords({ current: "", next: "", confirm: "" });
      notify(t("settings.passwordChanged"), "success");
      window.setTimeout(() => {
        router.replace("/admin/login");
        router.refresh();
      }, 1000);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setChanging(false);
    }
  }

  const content = loading || !profile ? (
    <LoadingBlock label={t("common.loading")} />
  ) : (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="p-5 md:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
            <UserRound className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-brand">{t("settings.profile")}</h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">{adminRoleLabel(profile.role, t)}</p>
          </div>
        </div>
        <form onSubmit={saveProfile} className="space-y-4">
          <Field label={t("users.name")} required>
            <Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={160} />
          </Field>
          <Field label={t("common.email")}>
            <div className="relative">
              <Mail className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
              <Input value={profile.email} disabled dir="ltr" className="ps-10" />
            </div>
          </Field>
          <div className="grid gap-3 rounded-2xl bg-panel p-4 text-[11px] leading-6 text-ink-muted sm:grid-cols-2">
            <p>{t("common.role")}: <strong className="text-ink-secondary">{adminRoleLabel(profile.role, t)}</strong></p>
            <p>{t("users.lastLogin")}: <strong className="text-ink-secondary">{formatAdminDate(profile.lastLoginAt, locale)}</strong></p>
          </div>
          <div className="flex justify-end border-t border-divider pt-5">
            <Button type="submit" variant="sage" disabled={saving || !name.trim()}>
              <Save className="h-4 w-4" />
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5 md:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
            <KeyRound className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-brand">{t("settings.changePassword")}</h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">12+ · A–Z · 0–9</p>
          </div>
        </div>
        <form onSubmit={changePassword} className="space-y-4">
          <Field label={t("settings.currentPassword")} required>
            <Input type="password" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} required maxLength={200} autoComplete="current-password" dir="ltr" />
          </Field>
          <Field label={t("settings.newPassword")} required>
            <Input type="password" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} required minLength={12} maxLength={128} autoComplete="new-password" dir="ltr" />
          </Field>
          <Field label={t("settings.confirmPassword")} required>
            <Input type="password" value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} required minLength={12} maxLength={128} autoComplete="new-password" dir="ltr" />
          </Field>
          <p className="flex items-start gap-2 rounded-xl bg-limestone p-3 text-[11px] leading-6 text-ink-muted">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage-brand" aria-hidden />
            {t("settings.passwordChanged")}
          </p>
          <div className="flex justify-end border-t border-divider pt-5">
            <Button type="submit" variant="sage" disabled={changing}>
              <KeyRound className="h-4 w-4" />
              {changing ? t("common.saving") : t("settings.changePassword")}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );

  if (embedded) return <div className="mt-6">{content}</div>;
  return (
    <div>
      <PageHeader title={t("profile.title")} subtitle={t("profile.subtitle")} />
      {content}
    </div>
  );
}