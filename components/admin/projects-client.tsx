"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  Building2,
  ExternalLink,
  FolderKanban,
  Image as ImageIcon,
  Pencil,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import { api, formatNumber, slugifyClient, tError } from "@/lib/admin/client";
import { useAdminI18n, type AdminLocale } from "@/lib/admin/i18n";
import { hasPermission } from "@/lib/rbac";
import { LocaleTabs, LocalizedField, type LocalizedValue } from "./forms";
import { useAdmin } from "./admin-provider";
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Table,
  Td,
  Textarea,
  Th,
} from "./ui";

interface ProjectRow {
  id: number;
  code: string;
  slug: string;
  name: LocalizedValue;
  address: LocalizedValue;
  district: LocalizedValue;
  description: LocalizedValue;
  tagline: LocalizedValue;
  deed: LocalizedValue;
  features: Record<AdminLocale, string[]>;
  status: "active" | "presale" | "completed" | "soon";
  pricePerSqm: number;
  completion: number;
  floors: number;
  basementFloors: number;
  startDate: string | null;
  endDate: string | null;
  latitude: number | null;
  longitude: number | null;
  locationVerified: boolean;
  mapX: number;
  mapY: number;
  sunFacing: boolean;
  soldOutFloors: number[];
  videoUrls: string[];
  published: boolean;
  archivedAt: string | null;
  sortOrder: number;
  unitCount: number;
  mediaCount: number;
}

interface FormState {
  code: string;
  slug: string;
  name: LocalizedValue;
  address: LocalizedValue;
  district: LocalizedValue;
  description: LocalizedValue;
  tagline: LocalizedValue;
  deed: LocalizedValue;
  features: LocalizedValue;
  status: ProjectRow["status"];
  pricePerSqm: string;
  completion: string;
  floors: string;
  basementFloors: string;
  startDate: string;
  endDate: string;
  latitude: string;
  longitude: string;
  locationVerified: boolean;
  mapX: string;
  mapY: string;
  sunFacing: boolean;
  soldOutFloors: string;
  videoUrls: string;
  published: boolean;
  sortOrder: string;
}

const emptyLocalized = (): LocalizedValue => ({ fa: "", en: "", ps: "" });

function emptyForm(): FormState {
  return {
    code: "",
    slug: "",
    name: emptyLocalized(),
    address: emptyLocalized(),
    district: emptyLocalized(),
    description: emptyLocalized(),
    tagline: emptyLocalized(),
    deed: emptyLocalized(),
    features: emptyLocalized(),
    status: "active",
    pricePerSqm: "0",
    completion: "0",
    floors: "1",
    basementFloors: "0",
    startDate: "",
    endDate: "",
    latitude: "",
    longitude: "",
    locationVerified: false,
    mapX: "50",
    mapY: "50",
    sunFacing: true,
    soldOutFloors: "",
    videoUrls: "",
    published: true,
    sortOrder: "0",
  };
}

function toForm(project: ProjectRow): FormState {
  return {
    code: project.code,
    slug: project.slug,
    name: project.name,
    address: project.address,
    district: project.district ?? emptyLocalized(),
    description: project.description,
    tagline: project.tagline,
    deed: project.deed,
    features: { fa: (project.features?.fa || []).join("\n"), en: (project.features?.en || []).join("\n"), ps: (project.features?.ps || []).join("\n") },
    status: project.status,
    pricePerSqm: String(project.pricePerSqm),
    completion: String(project.completion),
    floors: String(project.floors),
    basementFloors: String(project.basementFloors),
    startDate: project.startDate ?? "",
    endDate: project.endDate ?? "",
    latitude: project.latitude === null ? "" : String(project.latitude),
    longitude: project.longitude === null ? "" : String(project.longitude),
    locationVerified: project.locationVerified,
    mapX: String(project.mapX),
    mapY: String(project.mapY),
    sunFacing: project.sunFacing,
    soldOutFloors: (project.soldOutFloors || []).join(", "),
    videoUrls: (project.videoUrls || []).join("\n"),
    published: project.published,
    sortOrder: String(project.sortOrder),
  };
}

function localizedName(value: LocalizedValue, locale: AdminLocale) {
  return value[locale] || value.en || value.fa || value.ps || "—";
}

export function ProjectsClient() {
  const { t, locale } = useAdminI18n();
  const { notify, user, formatMoney } = useAdmin();
  const params = useSearchParams();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<ProjectRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [locationReconfirmed, setLocationReconfirmed] = useState(false);
  const [formLocale, setFormLocale] = useState<AdminLocale>("fa");
  const [saving, setSaving] = useState(false);

  const canWrite = hasPermission(user.role, "projects:write");
  const canPublish = hasPermission(user.role, "projects:publish");
  const canArchive = hasPermission(user.role, "projects:archive");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const search = new URLSearchParams();
      if (query.trim()) search.set("q", query.trim());
      if (status) search.set("status", status);
      if (showArchived) search.set("archived", "true");
      const result = await api<{ projects: ProjectRow[] }>(
        `/api/admin/projects?${search.toString()}`,
      );
      setProjects(result.projects);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setLoading(false);
    }
  }, [notify, query, showArchived, status, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (params.get("new") !== "1" || !canWrite) return;
    const timer = window.setTimeout(() => {
      setForm(emptyForm());
      setLocationReconfirmed(false);
      setCreating(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [canWrite, params]);

  const modalOpen = creating || Boolean(editing);

  function openCreate() {
    setLocationReconfirmed(false);
    setForm(emptyForm());
    setFormLocale("fa");
    setCreating(true);
  }

  function openEdit(project: ProjectRow) {
    setLocationReconfirmed(false);
    setForm(toForm(project));
    setFormLocale("fa");
    setEditing(project);
  }

  function closeModal() {
    if (saving) return;
    setCreating(false);
    setEditing(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.fa || !form.name.en || !form.name.ps || !form.address.fa || !form.address.en || !form.address.ps) {
      notify(t("common.invalid"), "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: form.code,
        slug: form.slug || slugifyClient(`${form.code}-${form.name.en}`),
        name: form.name,
        address: form.address,
        district: form.district,
        description: form.description,
        tagline: form.tagline,
        deed: form.deed,
        features: Object.fromEntries((["fa", "en", "ps"] as const).map(lang => [lang, form.features[lang].split("\n").map(value => value.trim()).filter(Boolean)])),
        status: form.status,
        pricePerSqm: Number(form.pricePerSqm || 0),
        completion: Number(form.completion || 0),
        floors: Number(form.floors || 1),
        basementFloors: Number(form.basementFloors || 0),
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        latitude: form.latitude === "" ? null : Number(form.latitude),
        longitude: form.longitude === "" ? null : Number(form.longitude),
        locationVerified: form.locationVerified,
        confirmLocationChange: locationReconfirmed && form.locationVerified,
        mapX: Number(form.mapX || 50),
        mapY: Number(form.mapY || 50),
        sunFacing: form.sunFacing,
        soldOutFloors: form.soldOutFloors
          .split(",")
          .map((value) => Number(value.trim()))
          .filter((value) => Number.isInteger(value) && value >= 0),
        videoUrls: form.videoUrls
          .split("\n")
          .map((value) => value.trim())
          .filter(Boolean),
        published: form.published,
        sortOrder: Number(form.sortOrder || 0),
      };
      if (editing) {
        await api(`/api/admin/projects/${editing.id}`, { method: "PATCH", body: payload });
        notify(t("common.updated"), "success");
      } else {
        await api("/api/admin/projects", { method: "POST", body: payload });
        notify(t("common.created"), "success");
      }
      setCreating(false);
      setEditing(null);
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSaving(false);
    }
  }

  async function projectAction(project: ProjectRow, action: "publish" | "unpublish" | "archive" | "restore") {
    if (action === "archive" && !window.confirm(t("projects.archiveConfirm"))) return;
    try {
      await api(`/api/admin/projects/${project.id}`, {
        method: "PATCH",
        body: { action },
      });
      notify(t("common.updated"), "success");
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    }
  }

  const counts = useMemo(
    () => ({
      total: projects.length,
      published: projects.filter((project) => project.published && !project.archivedAt).length,
    }),
    [projects],
  );

  return (
    <div>
      <PageHeader
        title={t("projects.title")}
        subtitle={t("projects.subtitle")}
        actions={
          canWrite ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("projects.new")}
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-card-border bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("common.search")}
            className="ps-10"
            aria-label={t("common.search")}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-auto min-w-40" aria-label={t("common.status")}>
            <option value="">{t("common.all")}</option>
            <option value="active">{t("projects.status.active")}</option>
            <option value="presale">{t("projects.status.presale")}</option>
            <option value="completed">{t("projects.status.completed")}</option>
            <option value="soon">{t("projects.status.soon")}</option>
          </Select>
          <Checkbox label={t("common.archived")} checked={showArchived} onChange={setShowArchived} />
          <span className="text-xs text-ink-muted">
            {counts.total} · {counts.published} {t("dashboard.published")}
          </span>
        </div>
      </div>

      {loading ? (
        <LoadingBlock label={t("common.loading")} />
      ) : projects.length === 0 ? (
        <EmptyState
          title={t("projects.noProjects")}
          icon={<FolderKanban className="h-7 w-7" />}
          action={canWrite ? <Button onClick={openCreate}>{t("projects.new")}</Button> : undefined}
        />
      ) : (
        <Table minWidth={1040}>
          <thead>
            <tr>
              <Th>{t("projects.code")}</Th>
              <Th>{t("projects.name")}</Th>
              <Th>{t("common.status")}</Th>
              <Th>{t("projects.price")}</Th>
              <Th>{t("common.progress")}</Th>
              <Th>{t("projects.units")}</Th>
              <Th>{t("common.published")}</Th>
              <Th>{t("common.actions")}</Th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.id} className="hover:bg-panel/60">
                <Td className="font-bold text-slate-brand nums-latin">{project.code}</Td>
                <Td>
                  <div className="max-w-64">
                    <p className="truncate font-semibold text-slate-brand">{localizedName(project.name, locale)}</p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">{localizedName(project.address, locale)}</p>
                  </div>
                </Td>
                <Td><StatusBadge status={project.status} label={t(`projects.status.${project.status}` as never)} /></Td>
                <Td className="nums-latin">{formatMoney(project.pricePerSqm)}</Td>
                <Td>
                  <div className="flex min-w-32 items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-limestone">
                      <div className="h-full rounded-full bg-sage-brand" style={{ width: `${project.completion}%` }} />
                    </div>
                    <span className="nums-latin text-[11px] font-bold">{project.completion}%</span>
                  </div>
                </Td>
                <Td className="nums-latin">
                  {formatNumber(project.unitCount, locale)} / {formatNumber(project.mediaCount, locale)}
                </Td>
                <Td>
                  {project.archivedAt ? (
                    <Badge tone="rose">{t("common.archived")}</Badge>
                  ) : project.published ? (
                    <Badge tone="green">{t("common.published")}</Badge>
                  ) : (
                    <Badge tone="slate">{t("common.unpublished")}</Badge>
                  )}
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1.5">
                    {canWrite ? (
                      <button type="button" onClick={() => openEdit(project)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand" aria-label={t("common.edit")}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    {canPublish && !project.archivedAt ? (
                      <button type="button" onClick={() => void projectAction(project, project.published ? "unpublish" : "publish")} className="inline-flex h-8 items-center rounded-lg border border-card-border px-2.5 text-[11px] font-semibold text-ink-secondary hover:border-sage-brand hover:text-sage-brand">
                        {project.published ? t("common.unpublish") : t("common.publish")}
                      </button>
                    ) : null}
                    {canArchive ? (
                      <button type="button" onClick={() => void projectAction(project, project.archivedAt ? "restore" : "archive")} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand" aria-label={project.archivedAt ? t("common.restore") : t("common.archive")}>
                        {project.archivedAt ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </button>
                    ) : null}
                    <Link href={`/admin/media?projectId=${project.id}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand" aria-label={t("projects.manageMedia")}>
                      <ImageIcon className="h-3.5 w-3.5" />
                    </Link>
                    <Link href={`/admin/units?projectId=${project.id}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand" aria-label={t("projects.manageUnits")}>
                      <Building2 className="h-3.5 w-3.5" />
                    </Link>
                    {project.published && !project.archivedAt ? (
                      <Link href="/#communities" target="_blank" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand" aria-label={t("common.view")}>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal open={modalOpen} onClose={closeModal} title={editing ? t("projects.edit") : t("projects.new")} size="xl">
        <form onSubmit={submit} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-panel p-3">
            <LocaleTabs value={formLocale} onChange={setFormLocale} />
            <Checkbox label={t("projects.publishNow")} checked={form.published} onChange={(published) => setForm((current) => ({ ...current, published }))} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("projects.code")} htmlFor="project-code" required>
              <Input id="project-code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required maxLength={30} dir="ltr" />
            </Field>
            <Field label={t("projects.slug")} htmlFor="project-slug">
              <Input id="project-slug" disabled={!!editing} value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} maxLength={120} dir="ltr" placeholder={slugifyClient(`${form.code}-${form.name.en}`)} />
            </Field>
            <LocalizedField label={t("projects.name")} locale={formLocale} value={form.name} onChange={(name) => setForm({ ...form, name })} required maxLength={160} />
            <LocalizedField label={t("projects.tagline")} locale={formLocale} value={form.tagline} onChange={(tagline) => setForm({ ...form, tagline })} maxLength={400} />
            <LocalizedField label={t("common.address")} locale={formLocale} value={form.address} onChange={(address) => setForm({ ...form, address })} required maxLength={300} />
            <LocalizedField label={formLocale === "fa" ? "منطقه تأییدشده" : formLocale === "ps" ? "تایید شوې سیمه" : "Verified district"} locale={formLocale} value={form.district} onChange={(district) => setForm({ ...form, district })} maxLength={120} />
            <LocalizedField label={t("projects.deed")} locale={formLocale} value={form.deed} onChange={(deed) => setForm({ ...form, deed })} maxLength={160} />
            <div className="md:col-span-2">
              <LocalizedField label={formLocale === "en" ? "Verified features (one per line)" : formLocale === "fa" ? "امکانات تأییدشده (هر سطر یک مورد)" : "تایید شوي امکانات (په هره کرښه کې یو)"} locale={formLocale} value={form.features} onChange={(features) => setForm({ ...form, features })} multiline rows={3} maxLength={4800} />
            </div>
            <div className="md:col-span-2">
              <LocalizedField label={t("common.description")} locale={formLocale} value={form.description} onChange={(description) => setForm({ ...form, description })} multiline rows={5} maxLength={5000} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t("projects.status")}>
              <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as FormState["status"] })}>
                <option value="active">{t("projects.status.active")}</option>
                <option value="presale">{t("projects.status.presale")}</option>
                <option value="completed">{t("projects.status.completed")}</option>
                <option value="soon">{t("projects.status.soon")}</option>
              </Select>
            </Field>
            <Field label={t("projects.price")}>
              <Input type="number" min={0} value={form.pricePerSqm} onChange={(event) => setForm({ ...form, pricePerSqm: event.target.value })} dir="ltr" />
            </Field>
            <Field label={t("projects.completion")}>
              <Input type="number" min={0} max={100} value={form.completion} onChange={(event) => setForm({ ...form, completion: event.target.value })} dir="ltr" />
            </Field>
            <Field label={t("common.order")}>
              <Input type="number" min={0} value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: event.target.value })} dir="ltr" />
            </Field>
            <Field label={t("projects.floors")}>
              <Input type="number" min={1} max={200} value={form.floors} onChange={(event) => setForm({ ...form, floors: event.target.value })} dir="ltr" />
            </Field>
            <Field label={t("projects.basements")}>
              <Input type="number" min={0} max={20} value={form.basementFloors} onChange={(event) => setForm({ ...form, basementFloors: event.target.value })} dir="ltr" />
            </Field>
            <Field label={t("projects.startDate")}>
              <Input type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} dir="ltr" />
            </Field>
            <Field label={t("projects.endDate")}>
              <Input type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} dir="ltr" />
            </Field>
          </div>

          <fieldset className="rounded-2xl border border-divider p-4">
            <legend className="px-2 text-xs font-bold text-slate-brand">{t("projects.coordinates")}</legend>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label={t("projects.latitude")}>
                <Input type="number" step="any" min={-90} max={90} value={form.latitude} onChange={(event) => { setLocationReconfirmed(false); setForm({ ...form, latitude: event.target.value, locationVerified: false }); }} dir="ltr" />
              </Field>
              <Field label={t("projects.longitude")}>
                <Input type="number" step="any" min={-180} max={180} value={form.longitude} onChange={(event) => { setLocationReconfirmed(false); setForm({ ...form, longitude: event.target.value, locationVerified: false }); }} dir="ltr" />
              </Field>
            </div>
            <p className="mt-3 text-xs text-ink-muted">{formLocale === "en" ? "Enter district in all three languages, or leave all blank. Changing coordinates clears verification; check again only after confirming the new location." : formLocale === "fa" ? "منطقه را در هر سه زبان وارد کنید یا هر سه را خالی بگذارید. تغییر مختصات تأیید را برمی‌دارد؛ فقط پس از بررسی دوباره تأیید کنید." : "سیمه په درې واړو ژبو ولیکئ یا ټولې تشې پرېږدئ. د مختصاتو بدلون تایید پاکوي؛ یوازې تر بیا کتنې وروسته یې تایید کړئ."}</p>
            <div className="mt-4 flex flex-wrap gap-5">
              <Checkbox label={t("projects.verified")} checked={form.locationVerified} onChange={(locationVerified) => { setLocationReconfirmed(locationVerified); setForm({ ...form, locationVerified }); }} />
              <Checkbox label={t("projects.sunFacing")} checked={form.sunFacing} onChange={(sunFacing) => setForm({ ...form, sunFacing })} />
            </div>
          </fieldset>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("projects.soldFloors")}>
              <Input value={form.soldOutFloors} onChange={(event) => setForm({ ...form, soldOutFloors: event.target.value })} dir="ltr" placeholder="1, 2, 3" />
            </Field>
            <Field label={t("projects.videos")}>
              <Textarea value={form.videoUrls} onChange={(event) => setForm({ ...form, videoUrls: event.target.value })} rows={3} dir="ltr" placeholder="https://…" />
            </Field>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-divider pt-5 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={closeModal} disabled={saving}>{t("common.cancel")}</Button>
            <Button type="submit" variant="sage" disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}