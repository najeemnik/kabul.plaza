"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Download, FileSpreadsheet, FileText, RefreshCw } from "lucide-react";
import { api, formatNumber, tError } from "@/lib/admin/client";
import { useAdminI18n, type AdminLocale } from "@/lib/admin/i18n";
import { hasPermission } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";
import { formatCurrencyAmount, type CurrencySettings } from "@/lib/settings-config";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  StatCard,
  Table,
  Td,
  Th,
} from "./ui";

interface ProjectOption {
  id: number;
  code: string;
  name: { fa: string; en: string; ps: string };
}

interface Report {
  type: "sales" | "inquiries" | "projects" | "units";
  period: "daily" | "monthly";
  title: string;
  columns: { key: string; label: string; width?: number }[];
  rows: Record<string, string | number | null>[];
  groups: { period: string; count: number; amount: number }[];
  summary: Record<string, number>;
  currency: CurrencySettings;
}

const TYPES = ["sales", "inquiries", "projects", "units"] as const;
const periods = ["daily", "monthly"] as const;

function localized(value: { fa: string; en: string; ps: string }, locale: AdminLocale) {
  return value[locale] || value.en || value.fa || value.ps;
}

export function ReportsClient() {
  const { t, locale } = useAdminI18n();
  const { notify, user } = useAdmin();
  const [filters, setFilters] = useState({
    type: (hasPermission(user.role, "sales:read") ? "sales" : "units") as Report["type"],
    period: "daily" as Report["period"],
    projectId: "",
    status: "",
    from: "",
    to: "",
  });
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<"xlsx" | "pdf" | null>(null);
  const canExport = hasPermission(user.role, "reports:export");

  const query = useCallback(() => {
    const search = new URLSearchParams({
      type: filters.type,
      period: filters.period,
      locale,
      format: "json",
    });
    if (filters.projectId) search.set("projectId", filters.projectId);
    if (filters.status) search.set("status", filters.status);
    if (filters.from) search.set("from", filters.from);
    if (filters.to) search.set("to", filters.to);
    return search;
  }, [filters, locale]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<{ report: Report }>(`/api/admin/reports?${query()}`);
      setReport(result.report);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setLoading(false);
    }
  }, [notify, query, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void api<{ projects: ProjectOption[] }>("/api/admin/projects")
        .then((result) => setProjects(result.projects))
        .catch(() => undefined);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function exportReport(format: "xlsx" | "pdf") {
    setExporting(format);
    try {
      const search = query();
      search.set("format", format);
      const response = await fetch(`/api/admin/reports?${search}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!response.ok) {
        let message = "REQUEST_FAILED";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) message = payload.error;
        } catch {
          // A non-JSON error is handled by the status below.
        }
        throw new Error(message);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const disposition = response.headers.get("content-disposition") || "";
      const filename = /filename="([^"]+)"/.exec(disposition)?.[1] || `kabul-plaza-${filters.type}.${format}`;
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify(t("common.success"), "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : t("common.error"), "error");
    } finally {
      setExporting(null);
    }
  }

  const statusOptions = useMemo(() => {
    if (filters.type === "inquiries") {
      return ["new", "contacted", "in_progress", "completed", "rejected"];
    }
    if (filters.type === "projects") return ["active", "presale", "completed", "soon"];
    return ["available", "reserved", "sold"];
  }, [filters.type]);

  function summaryLabel(key: string) {
    const labels: Record<string, string> = {
      count: t("reports.count"),
      amount: t("reports.amount"),
      averageProgress: t("reports.averageProgress"),
      available: t("dashboard.available"),
      reserved: t("dashboard.reserved"),
      sold: t("dashboard.sold"),
    };
    return labels[key] || key;
  }

  return (
    <div>
      <PageHeader
        title={t("reports.title")}
        subtitle={t("reports.subtitle")}
        actions={
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}"}`} aria-hidden />
            {t("common.retry")}
          </Button>
        }
      />

      <Card className="mb-5 p-4 md:p-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <Field label={t("common.type")}>
            <Select value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value as Report["type"], status: "" })}>
              {TYPES.filter(type => (type !== "sales" || hasPermission(user.role, "sales:read")) && (type !== "inquiries" || hasPermission(user.role, "inquiries:read"))).map((type) => <option key={type} value={type}>{t(`reports.${type}` as never)}</option>)}
            </Select>
          </Field>
          <Field label={t("reports.period")}>
            <Select value={filters.period} onChange={(event) => setFilters({ ...filters, period: event.target.value as Report["period"] })}>
              {periods.map((period) => <option key={period} value={period}>{t(`reports.${period}` as never)}</option>)}
            </Select>
          </Field>
          <Field label={t("common.project")}>
            <Select value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}>
              <option value="">{t("common.all")}</option>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.code} · {localized(project.name, locale)}</option>)}
            </Select>
          </Field>
          <Field label={t("common.status")}>
            <Select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
              <option value="">{t("common.all")}</option>
              {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
            </Select>
          </Field>
          <Field label={t("common.from")}>
            <Input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} dir="ltr" />
          </Field>
          <Field label={t("common.to")}>
            <Input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} dir="ltr" />
          </Field>
        </div>
        <div className="mt-4 flex flex-col gap-3 border-t border-divider pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-ink-muted">{report?.title || t("reports.subtitle")}</p>
          {canExport ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void exportReport("xlsx")} disabled={Boolean(exporting) || !report}>
                <FileSpreadsheet className="h-4 w-4" />
                {exporting === "xlsx" ? t("common.loading") : t("reports.exportExcel")}
              </Button>
              <Button type="button" variant="sage" onClick={() => void exportReport("pdf")} disabled={Boolean(exporting) || !report}>
                <FileText className="h-4 w-4" />
                {exporting === "pdf" ? t("common.loading") : t("reports.exportPdf")}
              </Button>
            </div>
          ) : null}
        </div>
      </Card>

      {loading ? (
        <LoadingBlock label={t("common.loading")} />
      ) : !report ? (
        <EmptyState title={t("reports.noData")} icon={<BarChart3 className="h-7 w-7" />} />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Object.entries(report.summary).map(([key, value], index) => (
              <StatCard
                key={key}
                label={summaryLabel(key)}
                value={key === "amount" ? formatCurrencyAmount(value, locale, report.currency, 2) : key === "averageProgress" ? `${formatNumber(value, locale)}%` : formatNumber(value, locale)}
                icon={index === 0 ? <BarChart3 className="h-5 w-5" /> : <Download className="h-5 w-5" />}
                tone={index % 3 === 0 ? "sage" : index % 3 === 1 ? "slate" : "amber"}
              />
            ))}
          </div>

          {report.groups.length > 0 ? (
            <Card className="p-5">
              <h2 className="text-sm font-bold text-slate-brand">{t(`reports.${filters.period}` as never)} · {t("reports.summary")}</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {report.groups.map((group) => (
                  <div key={group.period} className="rounded-xl border border-card-border bg-panel p-3.5">
                    <p className="nums-latin text-xs font-bold text-slate-brand" dir="ltr">{group.period}</p>
                    <p className="nums-latin mt-2 text-lg font-bold text-sage-brand">{formatNumber(group.count, locale)}</p>
                    {group.amount > 0 ? <p className="nums-latin mt-1 text-[11px] text-ink-muted">{formatCurrencyAmount(group.amount, locale, report.currency, 2)}</p> : null}
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-divider px-5 py-4">
              <h2 className="text-sm font-bold text-slate-brand">{report.title}</h2>
              <span className="nums-latin text-xs text-ink-muted">{formatNumber(report.rows.length, locale)} {t("reports.count")}</span>
            </div>
            {report.rows.length === 0 ? (
              <div className="p-6"><EmptyState title={t("reports.noData")} /></div>
            ) : (
              <div className="kp-scrollbar overflow-x-auto">
                <Table minWidth={Math.max(760, report.columns.length * 140)}>
                  <thead>
                    <tr>{report.columns.map((column) => <Th key={column.key}>{column.label}</Th>)}</tr>
                  </thead>
                  <tbody>
                    {report.rows.slice(0, 500).map((row, index) => (
                      <tr key={index} className="hover:bg-panel/60">
                        {report.columns.map((column) => (
                          <Td key={column.key} className="nums-latin">
                            {typeof row[column.key] === "number"
                              ? formatNumber(row[column.key] as number, locale)
                              : row[column.key] ?? "—"}
                          </Td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
            {report.rows.length > 500 ? (
              <p className="border-t border-divider px-5 py-3 text-[11px] text-ink-muted">
                500 / {formatNumber(report.rows.length, locale)} · {t("common.export")}
              </p>
            ) : null}
          </Card>
        </div>
      )}
    </div>
  );
}