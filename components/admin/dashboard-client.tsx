"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock3,
  FolderKanban,
  Inbox,
  Plus,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { api, formatAdminDate, formatNumber, tError } from "@/lib/admin/client";
import { useAdminI18n } from "@/lib/admin/i18n";
import {
  Button,
  Card,
  EmptyState,
  LoadingBlock,
  PageHeader,
  StatCard,
  StatusBadge,
} from "./ui";
import { visitCopy } from "@/lib/visits/copy";
import { hasPermission } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";

interface DashboardData {
  stats: {
    projects: number;
    publishedProjects: number;
    averageProgress: number;
    units: number;
    availableUnits: number;
    reservedUnits: number;
    soldUnits: number;
    inquiries: number;
    todayInquiries: number;
    pendingVisits: number;
  };
  recentActivity: {
    id: number;
    action: string;
    outcome: string;
    actorEmail: string | null;
    entityType: string | null;
    entityId: string | null;
    createdAt: string;
  }[];
}

export function DashboardClient() {
  const { t, locale } = useAdminI18n();
  const { notify, user } = useAdmin();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<DashboardData>("/api/admin/dashboard");
      setData(result);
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

  if (loading && !data) return <LoadingBlock label={t("common.loading")} />;

  const stats = data?.stats;
  return (
    <div>
      {stats && hasPermission(user.role, "inquiries:read") && stats.pendingVisits > 0 && <Link href="/admin/visits" className="mb-5 block rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold text-amber-900">{visitCopy[locale].pendingCount}: {formatNumber(stats.pendingVisits, locale)} →</Link>}
      <PageHeader
        title={t("dashboard.title")}
        subtitle={t("dashboard.subtitle")}
        actions={
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
            {t("common.retry")}
          </Button>
        }
      />

      {stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t("dashboard.projects")} value={formatNumber(stats.projects, locale)} hint={`${formatNumber(stats.publishedProjects, locale)} ${t("dashboard.published")}`} icon={<FolderKanban className="h-5 w-5" />} />
            <StatCard label={t("dashboard.units")} value={formatNumber(stats.units, locale)} hint={`${formatNumber(stats.availableUnits, locale)} ${t("dashboard.available")}`} icon={<Building2 className="h-5 w-5" />} tone="slate" />
            <StatCard label={t("dashboard.inquiries")} value={formatNumber(stats.inquiries, locale)} hint={`${formatNumber(stats.todayInquiries, locale)} ${t("dashboard.today")}`} icon={<Inbox className="h-5 w-5" />} tone="sky" />
            <StatCard label={t("dashboard.sold")} value={formatNumber(stats.soldUnits, locale)} hint={`${formatNumber(stats.reservedUnits, locale)} ${t("dashboard.reserved")}`} icon={<CheckCircle2 className="h-5 w-5" />} tone="amber" />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
            <Card className="p-5 md:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-brand">{t("dashboard.construction")}</h2>
                  <p className="mt-1 text-xs text-ink-muted">{t("dashboard.subtitle")}</p>
                </div>
                <span className="nums-latin text-3xl font-bold text-sage-brand">
                  {formatNumber(stats.averageProgress, locale)}%
                </span>
              </div>
              <div className="mt-5 h-3 overflow-hidden rounded-full bg-limestone">
                <div className="h-full rounded-full bg-sage-brand transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, stats.averageProgress))}%` }} />
              </div>
              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  { label: t("dashboard.available"), value: stats.availableUnits, className: "text-[#1E6B4B]" },
                  { label: t("dashboard.reserved"), value: stats.reservedUnits, className: "text-[#9A6700]" },
                  { label: t("dashboard.sold"), value: stats.soldUnits, className: "text-slate-brand" },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-panel p-3 text-center">
                    <p className={`nums-latin text-xl font-bold ${item.className}`}>{formatNumber(item.value, locale)}</p>
                    <p className="mt-1 text-[11px] text-ink-muted">{item.label}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 md:p-6">
              <h2 className="text-sm font-bold text-slate-brand">{t("dashboard.quickActions")}</h2>
              <div className="mt-4 grid gap-2.5">
                <Link href="/admin/projects?new=1" className="flex items-center gap-3 rounded-xl border border-card-border bg-panel p-3.5 text-sm font-semibold text-ink-secondary transition-colors hover:border-sage-brand hover:text-sage-brand">
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("dashboard.newProject")}
                </Link>
                <Link href="/admin/inquiries" className="flex items-center gap-3 rounded-xl border border-card-border bg-panel p-3.5 text-sm font-semibold text-ink-secondary transition-colors hover:border-sage-brand hover:text-sage-brand">
                  <Inbox className="h-4 w-4" aria-hidden />
                  {t("dashboard.reviewInquiries")}
                </Link>
                <Link href="/admin/reports" className="flex items-center gap-3 rounded-xl border border-card-border bg-panel p-3.5 text-sm font-semibold text-ink-secondary transition-colors hover:border-sage-brand hover:text-sage-brand">
                  <TrendingUp className="h-4 w-4" aria-hidden />
                  {t("nav.reports")}
                </Link>
              </div>
            </Card>
          </div>

          <Card className="mt-5 overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-divider px-5 py-4">
              <h2 className="text-sm font-bold text-slate-brand">{t("dashboard.recent")}</h2>
              <Clock3 className="h-4 w-4 text-ink-muted" aria-hidden />
            </div>
            {data && data.recentActivity.length ? (
              <ul className="divide-y divide-divider">
                {data.recentActivity.map((event) => (
                  <li key={event.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-brand">{event.action}</p>
                      <p className="mt-1 truncate text-xs text-ink-muted">
                        {event.actorEmail || "system"} · {event.entityType || "system"}
                        {event.entityId ? ` #${event.entityId}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <StatusBadge status={event.outcome} label={t(`audit.${event.outcome}` as never)} />
                      <time className="text-[11px] text-ink-muted">{formatAdminDate(event.createdAt, locale)}</time>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5">
                <EmptyState title={t("dashboard.noActivity")} icon={<Users className="h-6 w-6" />} />
              </div>
            )}
          </Card>
        </>
      ) : (
        <EmptyState title={t("common.error")} action={<Button onClick={() => void load()}>{t("common.retry")}</Button>} />
      )}
    </div>
  );
}