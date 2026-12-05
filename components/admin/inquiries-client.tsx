"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Inbox,
  Mail,
  Phone,
  Search,
  Send,
  UserRound,
  XCircle,
} from "lucide-react";
import { api, formatAdminDate, formatNumber, tError } from "@/lib/admin/client";
import { useAdminI18n, type AdminLocale } from "@/lib/admin/i18n";
import { hasPermission } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  Table,
  Td,
  Textarea,
  Th,
} from "./ui";

interface ProjectOption {
  id: number;
  code: string;
  name: { fa: string; en: string; ps: string };
}

interface StaffOption {
  id: number;
  name: string;
  email: string;
  role: string;
}

interface InquiryRow {
  source: "land" | "portal";
  id: number;
  type: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  subject: string | null;
  message: string | null;
  locale: string;
  status: "new" | "contacted" | "in_progress" | "completed" | "rejected";
  projectId: number | null;
  assignedTo: number | null;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string | number | null>;
}

interface Note {
  id: number;
  note: string;
  actorName: string | null;
  actorEmail: string | null;
  createdAt: string;
}

const STATUSES = ["new", "contacted", "in_progress", "completed", "rejected"] as const;
const TYPES = [
  "apartment_purchase",
  "land_purchase",
  "partnership",
  "contact",
  "visit",
  "cooperation",
  "warranty",
  "other",
] as const;

function localized(value: { fa: string; en: string; ps: string }, locale: AdminLocale) {
  return value[locale] || value.en || value.fa || value.ps;
}

function statusKey(status: string) {
  return status === "in_progress" ? "inProgress" : status;
}

function typeKey(type: string) {
  const map: Record<string, string> = {
    apartment_purchase: "apartment",
    land_purchase: "land",
    partnership: "partnership",
    contact: "contact",
    visit: "visit",
    cooperation: "cooperation",
    warranty: "warranty",
    other: "other",
  };
  return map[type] ?? "other";
}

export function InquiriesClient() {
  const { t, locale } = useAdminI18n();
  const { notify, user } = useAdmin();
  const [rows, setRows] = useState<InquiryRow[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    type: "",
    status: "",
    projectId: "",
    assignedTo: "",
    from: "",
    to: "",
    q: "",
  });
  const [selected, setSelected] = useState<InquiryRow | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const canWrite = hasPermission(user.role, "inquiries:write");
  const canAssign = hasPermission(user.role, "inquiries:assign");
  const pageSize = 25;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const search = new URLSearchParams({
        limit: String(pageSize),
        offset: String(page * pageSize),
      });
      for (const [key, value] of Object.entries(filters)) {
        if (value) search.set(key, value);
      }
      const result = await api<{
        inquiries: InquiryRow[];
        pagination: { total: number };
        summary: Record<string, number>;
      }>(`/api/admin/inquiries?${search}`);
      setRows(result.inquiries);
      setTotal(result.pagination.total);
      setSummary(result.summary);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setLoading(false);
    }
  }, [filters, notify, page, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void api<{ projects: ProjectOption[] }>("/api/admin/projects")
        .then((result) => setProjects(result.projects))
        .catch(() => undefined);
      if (canAssign) {
        void api<{ staff: StaffOption[] }>("/api/admin/inquiries/assignees")
          .then((result) => setStaff(result.staff))
          .catch(() => undefined);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [canAssign]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("portal");
    if (!id || !/^[1-9]\d{0,9}$/.test(id)) return;
    let cancelled = false;
    void api<{ inquiry: InquiryRow; notes: Note[] }>(`/api/admin/inquiries/portal/${id}`).then(result => {
      if (!cancelled) { setSelected(result.inquiry); setNotes(result.notes); }
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  function updateFilter(key: keyof typeof filters, value: string) {
    setPage(0);
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function clearFilters() {
    setPage(0);
    setFilters({ type: "", status: "", projectId: "", assignedTo: "", from: "", to: "", q: "" });
  }

  async function openDetail(row: InquiryRow) {
    setSelected(row);
    setDetailLoading(true);
    setNotes([]);
    setNote("");
    try {
      const result = await api<{ inquiry: InquiryRow; notes: Note[] }>(
        `/api/admin/inquiries/${row.source}/${row.id}`,
      );
      setSelected(result.inquiry);
      setNotes(result.notes);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setDetailLoading(false);
    }
  }

  async function refreshDetail(row = selected) {
    if (!row) return;
    try {
      const result = await api<{ inquiry: InquiryRow; notes: Note[] }>(
        `/api/admin/inquiries/${row.source}/${row.id}`,
      );
      setSelected(result.inquiry);
      setNotes(result.notes);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setDetailLoading(false);
    }
  }

  async function updateInquiry(patch: Record<string, unknown>) {
    if (!selected) return;
    setSaving(true);
    try {
      await api(`/api/admin/inquiries/${selected.source}/${selected.id}`, {
        method: "PATCH",
        body: patch,
      });
      notify(t("common.updated"), "success");
      await Promise.all([refreshDetail(selected), load()]);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSaving(false);
    }
  }

  async function addNote(event: FormEvent) {
    event.preventDefault();
    if (!selected || !note.trim()) return;
    setSaving(true);
    try {
      await api(`/api/admin/inquiries/${selected.source}/${selected.id}`, {
        method: "POST",
        body: { note: note.trim() },
      });
      setNote("");
      notify(t("common.created"), "success");
      await refreshDetail(selected);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSaving(false);
    }
  }

  const countFor = (status: string) => Number(summary[status] ?? 0);

  return (
    <div>
      <PageHeader title={t("inquiries.title")} subtitle={t("inquiries.subtitle")} />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => updateFilter("status", filters.status === status ? "" : status)}
            className={`rounded-2xl border p-4 text-start transition-colors ${
              filters.status === status
                ? "border-sage-brand bg-sage-tint"
                : "border-card-border bg-white hover:border-sage-border"
            }`}
          >
            <span className="text-[11px] font-semibold text-ink-muted">
              {t(`inquiries.${statusKey(status)}` as never)}
            </span>
            <span className="nums-latin mt-1 block text-2xl font-bold text-slate-brand">
              {formatNumber(countFor(status), locale)}
            </span>
          </button>
        ))}
      </div>

      <Card className="mb-5 p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <Input
              value={filters.q}
              onChange={(event) => updateFilter("q", event.target.value)}
              className="ps-10"
              placeholder={t("common.search")}
              aria-label={t("common.search")}
            />
          </div>
          <Select value={filters.type} onChange={(event) => updateFilter("type", event.target.value)} aria-label={t("common.type")}>
            <option value="">{t("inquiries.allTypes")}</option>
            {TYPES.map((type) => (
              <option key={type} value={type}>{t(`inquiries.${typeKey(type)}` as never)}</option>
            ))}
          </Select>
          <Select value={filters.projectId} onChange={(event) => updateFilter("projectId", event.target.value)} aria-label={t("common.project")}>
            <option value="">{t("common.all")} · {t("common.project")}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>{project.code} · {localized(project.name, locale)}</option>
            ))}
          </Select>
          <Select value={filters.status} onChange={(event) => updateFilter("status", event.target.value)} aria-label={t("common.status")}>
            <option value="">{t("common.all")} · {t("common.status")}</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>{t(`inquiries.${statusKey(status)}` as never)}</option>
            ))}
          </Select>
          <Field label={t("common.from")}>
            <Input type="date" value={filters.from} onChange={(event) => updateFilter("from", event.target.value)} dir="ltr" />
          </Field>
          <Field label={t("common.to")}>
            <Input type="date" value={filters.to} onChange={(event) => updateFilter("to", event.target.value)} dir="ltr" />
          </Field>
          <div className="flex items-end">
            <Button type="button" variant="outline" onClick={clearFilters} className="w-full">
              {t("common.clear")}
            </Button>
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingBlock label={t("common.loading")} />
      ) : rows.length === 0 ? (
        <EmptyState title={t("inquiries.noInquiries")} icon={<Inbox className="h-7 w-7" />} />
      ) : (
        <>
          <Table minWidth={1020}>
            <thead>
              <tr>
                <Th>{t("common.name")}</Th>
                <Th>{t("common.type")}</Th>
                <Th>{t("common.phone")}</Th>
                <Th>{t("common.project")}</Th>
                <Th>{t("common.status")}</Th>
                <Th>{t("common.date")}</Th>
                <Th>{t("common.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.source}-${row.id}`} className="hover:bg-panel/60">
                  <Td>
                    <div className="max-w-52">
                      <p className="truncate font-bold text-slate-brand">{row.fullName}</p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-muted">{row.email || row.subject || "—"}</p>
                    </div>
                  </Td>
                  <Td><Badge tone="slate">{t(`inquiries.${typeKey(row.type)}` as never)}</Badge></Td>
                  <Td className="nums-latin" dir="ltr">{row.phone || "—"}</Td>
                  <Td>{row.projectId ? projects.find((item) => item.id === row.projectId)?.code || `#${row.projectId}` : "—"}</Td>
                  <Td><StatusBadge status={row.status} label={t(`inquiries.${statusKey(row.status)}` as never)} /></Td>
                  <Td className="whitespace-nowrap text-xs">{formatAdminDate(row.createdAt, locale)}</Td>
                  <Td>
                    <Button type="button" variant="outline" size="sm" onClick={() => void openDetail(row)}>
                      {t("common.details")}
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />
        </>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setDetailLoading(false);
        }}
        title={selected ? `${t(`inquiries.${typeKey(selected.type)}` as never)} · #${selected.id}` : ""}
        size="xl"
      >
        {selected ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
            <div className="min-w-0 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-panel p-4">
                  <p className="text-[11px] font-semibold text-ink-muted">{t("common.name")}</p>
                  <p className="mt-1 font-bold text-slate-brand">{selected.fullName}</p>
                  {selected.email ? <p className="mt-2 flex items-center gap-2 text-xs text-ink-secondary" dir="ltr"><Mail className="h-3.5 w-3.5" />{selected.email}</p> : null}
                  {selected.phone ? <p className="mt-2 flex items-center gap-2 text-xs text-ink-secondary" dir="ltr"><Phone className="h-3.5 w-3.5" />{selected.phone}</p> : null}
                </div>
                <div className="rounded-2xl bg-panel p-4">
                  <p className="text-[11px] font-semibold text-ink-muted">{t("common.date")}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs font-semibold text-slate-brand"><CalendarDays className="h-3.5 w-3.5" />{formatAdminDate(selected.createdAt, locale)}</p>
                  <p className="mt-2 text-[11px] text-ink-muted">{t("common.language")}: {selected.locale.toUpperCase()}</p>
                  <div className="mt-2"><StatusBadge status={selected.status} label={t(`inquiries.${statusKey(selected.status)}` as never)} /></div>
                </div>
              </div>

              {selected.subject ? (
                <div>
                  <h3 className="text-xs font-bold text-slate-brand">{t("inquiries.subject")}</h3>
                  <p className="mt-2 text-sm leading-7 text-ink-secondary">{selected.subject}</p>
                </div>
              ) : null}

              <div>
                <h3 className="text-xs font-bold text-slate-brand">{t("inquiries.message")}</h3>
                <p className="mt-2 whitespace-pre-wrap rounded-2xl border border-card-border bg-white p-4 text-sm leading-8 text-ink-secondary">
                  {selected.message || "—"}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-brand">{t("inquiries.metadata")}</h3>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {Object.entries(selected.metadata).map(([key, value]) => (
                    <div key={key} className="rounded-xl bg-limestone px-3 py-2.5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{key}</dt>
                      <dd className="mt-1 text-xs font-semibold text-ink-secondary">{value ?? "—"}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-brand">{t("common.notes")}</h3>
                <div className="mt-3 space-y-3">
                  {notes.length === 0 ? (
                    <p className="text-xs text-ink-muted">{t("common.empty")}</p>
                  ) : (
                    notes.map((item) => (
                      <div key={item.id} className="rounded-2xl border border-card-border bg-panel p-4">
                        <p className="whitespace-pre-wrap text-sm leading-7 text-ink-secondary">{item.note}</p>
                        <p className="mt-2 text-[10px] text-ink-muted">
                          {item.actorName || item.actorEmail || "—"} · {formatAdminDate(item.createdAt, locale)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                {canWrite ? (
                  <form onSubmit={addNote} className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <Textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder={t("inquiries.internalNote")}
                      maxLength={3000}
                      rows={2}
                      className="min-h-0 flex-1"
                    />
                    <Button type="submit" variant="sage" disabled={saving || !note.trim()} className="sm:self-end">
                      <Send className="h-4 w-4" />{t("common.addNote")}
                    </Button>
                  </form>
                ) : null}
              </div>
            </div>

            <aside className="space-y-4">
              <Card className="p-4">
                <h3 className="text-xs font-bold text-slate-brand">{t("inquiries.statusHistory")}</h3>
                <div className="mt-3 space-y-2">
                  {STATUSES.map((status) => {
                    const active = selected.status === status;
                    const Icon = status === "completed" ? CheckCircle2 : status === "rejected" ? XCircle : Clock3;
                    return (
                      <button
                        key={status}
                        type="button"
                        disabled={!canWrite || saving || active}
                        onClick={() => void updateInquiry({ status })}
                        className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-xs font-semibold transition-colors ${
                          active
                            ? "border-sage-brand bg-sage-tint text-sage-dark"
                            : "border-card-border text-ink-secondary hover:border-sage-brand disabled:opacity-60"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden />
                        {t(`inquiries.${statusKey(status)}` as never)}
                      </button>
                    );
                  })}
                </div>
              </Card>

              <Card className="space-y-4 p-4">
                <Field label={t("common.project")}>
                  <Select
                    value={selected.projectId ?? ""}
                    disabled={!canWrite || saving}
                    onChange={(event) => void updateInquiry({ projectId: event.target.value ? Number(event.target.value) : null })}
                  >
                    <option value="">{t("common.none")}</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>{project.code}</option>
                    ))}
                  </Select>
                </Field>
                {canAssign ? (
                  <Field label={t("inquiries.assignee")}>
                    <Select
                      value={selected.assignedTo ?? ""}
                      disabled={saving}
                      onChange={(event) => void updateInquiry({ assignedTo: event.target.value ? Number(event.target.value) : null })}
                    >
                      <option value="">{t("inquiries.unassigned")}</option>
                      {staff.map((person) => (
                        <option key={person.id} value={person.id}>{person.name || person.email}</option>
                      ))}
                    </Select>
                  </Field>
                ) : (
                  <div>
                    <p className="text-xs font-semibold text-ink-secondary">{t("inquiries.assignee")}</p>
                    <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted"><UserRound className="h-3.5 w-3.5" />{staff.find((person) => person.id === selected.assignedTo)?.name || t("inquiries.unassigned")}</p>
                  </div>
                )}
              </Card>
              {detailLoading ? <LoadingBlock label={t("common.loading")} /> : null}
            </aside>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}