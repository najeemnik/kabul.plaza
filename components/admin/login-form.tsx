"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { login } from "@/lib/admin/client";
import { AdminI18nProvider, useAdminI18n } from "@/lib/admin/i18n";
import { hasPermission } from "@/lib/rbac";
import { BrandLockup, BrandMark } from "@/components/brand-logo";
import { Button, Field, Input, Spinner } from "./ui";

function LoginFormInner() {
  const { t, dir } = useAdminI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    params.get("error") === "forbidden" ? t("common.noAccess") : null,
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await login(email.trim(), password);
      const requested = params.get("next");
      const fallback = hasPermission(result.user.role, "dashboard:view")
        ? "/admin/dashboard"
        : "/admin/reports";
      const destination =
        requested && requested.startsWith("/admin/") && !requested.startsWith("//")
          ? requested
          : fallback;
      router.replace(destination);
      router.refresh();
    } catch (caught) {
      const status =
        typeof caught === "object" && caught && "status" in caught
          ? Number((caught as { status: number }).status)
          : 0;
      setError(status === 429 ? t("login.locked") : t("login.invalid"));
    } finally {
      setLoading(false);
    }
  }

  const Arrow = dir === "rtl" ? "rotate-180" : "";

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-slate-brand lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="absolute inset-0 opacity-30" aria-hidden>
          <div className="absolute -start-24 top-1/4 h-96 w-96 rounded-full bg-sage-brand/50 blur-3xl" />
          <div className="absolute -end-24 bottom-0 h-[28rem] w-[28rem] rounded-full bg-[#C6D8D2]/25 blur-3xl" />
          <svg className="absolute inset-0 h-full w-full opacity-[0.08]" aria-hidden>
            <defs>
              <pattern id="kp-grid" width="56" height="56" patternUnits="userSpaceOnUse">
                <path d="M56 0H0V56" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#kp-grid)" />
          </svg>
        </div>

        <div className="relative">
          <BrandLockup
            name="Kabul Plaza"
            subtitle={t("brand.console")}
            tone="dark"
            priority
          />
        </div>

        <div className="relative max-w-xl">
          <div className="kp-logo-enter relative mb-8 h-20 w-20 overflow-hidden rounded-3xl border border-white/20 bg-white/95 p-2 shadow-2xl">
            <BrandMark className="h-full w-full" priority />
          </div>
          <h1 className="font-display text-4xl font-semibold leading-tight text-white xl:text-5xl">
            {t("login.subtitle")}
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-8 text-white/65">
            {t("login.note")}
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            {[t("nav.projects"), t("nav.inquiries"), t("nav.reports")].map((item) => (
              <span key={item} className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75">
                {item}
              </span>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/40">
          © 2026 Kabul Plaza Construction &amp; Development
        </p>
      </section>

      <section className="flex items-center justify-center bg-canvas p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandLockup name={t("brand.name")} subtitle={t("brand.console")} />
          </div>
          <div className="rounded-3xl border border-card-border bg-white p-6 shadow-[0_24px_70px_-40px_rgba(30,41,59,0.4)] sm:p-8">
            <div className="mb-7">
              <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-tint text-sage-brand">
                <ShieldCheck className="h-5 w-5" aria-hidden />
              </span>
              <h2 className="font-display text-2xl font-bold text-slate-brand">
                {t("login.title")}
              </h2>
              <p className="mt-2 text-sm leading-6 text-ink-muted lg:hidden">
                {t("login.subtitle")}
              </p>
            </div>

            <form onSubmit={submit} className="space-y-5">
              <Field label={t("login.email")} htmlFor="admin-email" required>
                <div className="relative">
                  <Mail className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                  <Input
                    id="admin-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    maxLength={200}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="ps-10"
                    dir="ltr"
                  />
                </div>
              </Field>

              <Field label={t("login.password")} htmlFor="admin-password" required>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                  <Input
                    id="admin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    maxLength={200}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="px-10"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-slate-brand"
                    aria-label={showPassword ? t("common.hidePassword") : t("common.showPassword")}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>

              {error ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-6 text-red-700">
                  {error}
                </p>
              ) : null}

              <Button type="submit" variant="sage" className="w-full py-3" disabled={loading}>
                {loading ? <Spinner /> : <ShieldCheck className="h-4 w-4" aria-hidden />}
                {loading ? t("login.submitting") : t("login.submit")}
              </Button>
            </form>
          </div>

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-ink-muted transition-colors hover:text-sage-brand"
          >
            <ArrowLeft className={`h-3.5 w-3.5 ${Arrow}`} aria-hidden />
            {t("login.backSite")}
          </Link>
        </div>
      </section>
    </div>
  );
}

export function LoginForm() {
  return (
    <AdminI18nProvider>
      <LoginFormInner />
    </AdminI18nProvider>
  );
}