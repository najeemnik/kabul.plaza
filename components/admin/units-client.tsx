"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { api, formatNumber, tError } from "@/lib/admin/client";
import { useAdminI18n, type AdminLocale } from "@/lib/admin/i18n";
import { hasPermission } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";
import { SalesWorkflow } from "./sales-workflow";
import { InventoryStructure } from "./inventory-structure";
import { PricingPolicy } from "./pricing-policy";
import { UnitMediaEditor } from "./unit-media";
import {
  Button,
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

interface ProjectOption {
  id: number;
  code: string;
  name: { fa: string; en: string; ps: string };
}

interface UnitRow {
  id: number;
  projectId: number;
  code: string;
  buildingId: number | null;
  floorId: number | null;
  bathrooms: number | null;
  unitType: string | null;
  description: { fa: string; en: string; ps: string } | null;
  floor: number;
  areaSqm: number;
  pricePerSqm: number | null;
  pricePerSqmMinor: number | null;
  bedrooms: number | null;
  status: "available" | "reserved" | "sold" | "unavailable";
  salePrice: number | null;
  notes: string | null;
  soldAt: string | null;
  projectCode: string;
  projectName: { fa: string; en: string; ps: string };
}

interface FormState {
  projectId: string;
  code: string;
  buildingId: string;
  floorId: string;
  bathrooms: string;
  unitType: string;
  description: { fa: string; en: string; ps: string };
  floor: string;
  areaSqm: string;
  pricePerSqm: string;
  bedrooms: string;
  status: UnitRow["status"];
  salePrice: string;
  soldAt: string;
  notes: string;
}

function emptyForm(projectId = ""): FormState {
  return {
    projectId,
    code: "",
    buildingId: "",
    floorId: "",
    bathrooms: "",
    unitType: "",
    description: { fa: "", en: "", ps: "" },
    floor: "",
    areaSqm: "",
    pricePerSqm: "",
    bedrooms: "",
    status: "available",
    salePrice: "",
    soldAt: "",
    notes: "",
  };
}

function name(value: { fa: string; en: string; ps: string }, locale: AdminLocale) {
  return value[locale] || value.en || value.fa || value.ps;
}

export function UnitsClient() {
  const { t, locale } = useAdminI18n();
  const { notify, user, formatMoney } = useAdmin();
  const params = useSearchParams();
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectId, setProjectId] = useState(params.get("projectId") || "");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<UnitRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm(projectId));
  const [saving, setSaving] = useState(false);
  const [workflow, setWorkflow] = useState<UnitRow | null>(null);
  const [structure, setStructure] = useState<{ buildings: { id: number; name: string }[]; floors: { id: number; buildingId: number; number: number }[] }>({ buildings: [], floors: [] });
  const [structureVersion, setStructureVersion] = useState(0);
  const labels = locale === "fa" ? { building: "ساختمان", floor: "طبقه ثبت‌شده", bathrooms: "حمام و تشناب", type: "نوع واحد", none: "نامشخص — نیاز به ورود" } : locale === "ps" ? { building: "ودانۍ", floor: "ثبت شوی پوړ", bathrooms: "تشنابونه", type: "د واحد ډول", none: "نامعلوم — ننوتلو ته اړتیا لري" } : { building: "Building", floor: "Recorded floor", bathrooms: "Bathrooms", type: "Unit type", none: "Unknown — needs entry" };
  const canWrite = hasPermission(user.role, "units:write");

  const loadProjects = useCallback(async () => {
    try {
      const result = await api<{ projects: ProjectOption[] }>("/api/admin/projects");
      setProjects(result.projects);
    } catch {
      // The unit list still works when the project filter cannot be loaded.
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const search = new URLSearchParams();
      if (projectId) search.set("projectId", projectId);
      if (status) search.set("status", status);
      const result = await api<{ units: UnitRow[] }>(`/api/admin/units?${search}`);
      setUnits(result.units);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setLoading(false);
    }
  }, [notify, projectId, status, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadProjects(), 0);
    return () => window.clearTimeout(timer);
  }, [loadProjects]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!form.projectId) return;
    const controller = new AbortController();
    api<{ buildings: { id: number; name: string }[]; floors: { id: number; buildingId: number; number: number }[] }>(`/api/admin/inventory-structure?projectId=${encodeURIComponent(form.projectId)}`, { signal: controller.signal }).then(setStructure).catch(() => undefined);
    return () => controller.abort();
  }, [form.projectId, structureVersion]);

  function openCreate() {
    setForm(emptyForm(projectId));
    setCreating(true);
  }

  function openEdit(unit: UnitRow) {
    setForm({
      projectId: String(unit.projectId),
      code: unit.code,
      buildingId: unit.buildingId ? String(unit.buildingId) : "",
      floorId: unit.floorId ? String(unit.floorId) : "",
      bathrooms: unit.bathrooms === null ? "" : String(unit.bathrooms),
      unitType: unit.unitType ?? "",
      description: unit.description ?? { fa: "", en: "", ps: "" },
      floor: String(unit.floor),
      areaSqm: String(unit.areaSqm),
      pricePerSqm: unit.pricePerSqmMinor !== null ? (unit.pricePerSqmMinor / 100).toFixed(2) : unit.pricePerSqm === null ? "" : String(unit.pricePerSqm),
      bedrooms: unit.bedrooms === null ? "" : String(unit.bedrooms),
      status: unit.status,
      salePrice: unit.salePrice === null ? "" : String(unit.salePrice),
      soldAt: unit.soldAt ? unit.soldAt.slice(0, 10) : "",
      notes: unit.notes ?? "",
    });
    setEditing(unit);
  }

  function closeModal() {
    if (!saving) {
      setCreating(false);
      setEditing(null);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (form.status === "sold" && (!form.salePrice || Number(form.salePrice) <= 0)) {
      notify(t("units.saleRequired"), "error");
      return;
    }
    const match = form.pricePerSqm === "" ? null : /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(form.pricePerSqm.trim());
    if (form.pricePerSqm !== "" && !match) { notify(t("common.invalid"), "error"); return; }
    const minor = match ? Number(BigInt(match[1]) * BigInt(100) + BigInt((match[2] || "").padEnd(2, "0"))) : null;
    if (minor !== null && (minor <= 0 || minor > 100_000_000_000)) { notify(t("common.invalid"), "error"); return; }
    setSaving(true);
    try {
      const payload = {
        projectId: Number(form.projectId),
        code: form.code,
        floor: Number(form.floor),
        buildingId: form.buildingId ? Number(form.buildingId) : null,
        floorId: form.floorId ? Number(form.floorId) : null,
        bathrooms: form.bathrooms === "" ? null : Number(form.bathrooms),
        unitType: form.unitType || null,
        description: form.description,
        areaSqm: Number(form.areaSqm),
        pricePerSqm: null,
        pricePerSqmMinor: minor,
        bedrooms: form.bedrooms === "" ? null : Number(form.bedrooms),
        status: form.status,
        salePrice: form.salePrice === "" ? null : Number(form.salePrice),
        soldAt: form.soldAt ? `${form.soldAt}T00:00:00.000Z` : null,
        notes: form.notes || null,
      };
      if (editing) {
        await api(`/api/admin/units/${editing.id}`, { method: "PATCH", body: payload });
      } else {
        await api("/api/admin/units", { method: "POST", body: payload });
      }
      notify(editing ? t("common.updated") : t("common.created"), "success");
      setCreating(false);
      setEditing(null);
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove(unit: UnitRow) {
    if (!window.confirm(t("common.confirmArchive"))) return;
    try {
      await api(`/api/admin/units?id=${unit.id}`, { method: "DELETE", body: {} });
      notify(t("common.updated"), "success");
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    }
  }

  return (
    <div>
      <PageHeader
        title={t("units.title")}
        subtitle={t("units.subtitle")}
        actions={canWrite ? <Button onClick={openCreate}><Plus className="h-4 w-4" />{t("units.new")}</Button> : null}
      />

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-card-border bg-white p-4 sm:flex-row sm:items-center">
        <Select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="sm:max-w-xs" aria-label={t("common.project")}>
          <option value="">{t("common.all")} · {t("common.project")}</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>{project.code} · {name(project.name, locale)}</option>
          ))}
        </Select>
        <Select value={status} onChange={(event) => setStatus(event.target.value)} className="sm:max-w-48" aria-label={t("common.status")}>
          <option value="">{t("common.all")}</option>
          <option value="available">{t("units.status.available")}</option>
          <option value="reserved">{t("units.status.reserved")}</option>
          <option value="sold">{t("units.status.sold")}</option>
          <option value="unavailable">{t("units.status.unavailable")}</option>
        </Select>
      </div>

      {projectId && hasPermission(user.role, "projects:write") ? <PricingPolicy key={projectId} projectId={projectId} /> : null}
      {projectId && canWrite ? <InventoryStructure key={projectId} projectId={projectId} onChanged={() => setStructureVersion(v => v + 1)} /> : null}

      {loading ? (
        <LoadingBlock label={t("common.loading")} />
      ) : units.length === 0 ? (
        <EmptyState title={t("units.noUnits")} icon={<Building2 className="h-7 w-7" />} action={canWrite ? <Button onClick={openCreate}>{t("units.new")}</Button> : undefined} />
      ) : (
        <Table minWidth={960}>
          <thead>
            <tr>
              <Th>{t("units.code")}</Th>
              <Th>{t("common.project")}</Th>
              <Th>{t("units.floor")}</Th>
              <Th>{t("units.area")}</Th>
              <Th>{t("units.bedrooms")}</Th>
              <Th>{t("common.status")}</Th>
              <Th>{t("units.salePrice")}</Th>
              <Th>{t("units.soldAt")}</Th>
              {canWrite ? <Th>{t("common.actions")}</Th> : null}
            </tr>
          </thead>
          <tbody>
            {units.map((unit) => (
              <tr key={unit.id} className="hover:bg-panel/60">
                <Td className="font-bold text-slate-brand nums-latin">{unit.code}</Td>
                <Td><span className="nums-latin">{unit.projectCode}</span> · {name(unit.projectName, locale)}</Td>
                <Td className="nums-latin">{formatNumber(unit.floor, locale)}</Td>
                <Td className="nums-latin">{formatNumber(unit.areaSqm, locale)}</Td>
                <Td className="nums-latin">{unit.bedrooms ?? "—"}</Td>
                <Td><StatusBadge status={unit.status} label={t(`units.status.${unit.status}` as never)} /></Td>
                <Td className="nums-latin">{unit.salePrice === null ? "—" : formatMoney(unit.salePrice)}</Td>
                <Td className="nums-latin">{unit.soldAt ? unit.soldAt.slice(0, 10) : "—"}</Td>
                {canWrite ? (
                  <Td>
                    <div className="flex gap-1.5">
                      {hasPermission(user.role, "sales:read") ? <button type="button" onClick={() => setWorkflow(unit)} className="rounded-lg border border-card-border px-2 text-xs font-semibold" aria-label={locale === "en" ? "Sales workflow" : locale === "fa" ? "رزرو و فروش" : "رزرو او پلور"}>$</button> : null}
                      <button type="button" onClick={() => openEdit(unit)} disabled={unit.status === "reserved" || unit.status === "sold"} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand" aria-label={t("common.edit")}><Pencil className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => void remove(unit)} disabled={unit.status === "reserved" || unit.status === "sold"} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50" aria-label={t("common.archive")}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </Td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      {workflow ? <SalesWorkflow key={workflow.id} unit={units.find(item => item.id === workflow.id) ?? workflow} onClose={() => setWorkflow(null)} onChanged={() => void load()} /> : null}

      <Modal open={creating || Boolean(editing)} onClose={closeModal} title={editing ? t("units.edit") : t("units.new")} size="lg">
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("common.project")} required>
              <Select value={form.projectId} onChange={(event) => setForm({ ...form, projectId: event.target.value, buildingId: "", floorId: "" })} required>
                <option value="">{t("common.none")}</option>
                {projects.map((project) => <option key={project.id} value={project.id}>{project.code} · {name(project.name, locale)}</option>)}
              </Select>
            </Field>
            <Field label={t("units.code")} required>
              <Input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required maxLength={40} dir="ltr" />
            </Field>
            <Field label={labels.building}>
              <Select value={form.buildingId} onChange={event => setForm({ ...form, buildingId: event.target.value, floorId: "" })}><option value="">{labels.none}</option>{structure.buildings.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>
            </Field>
            {form.buildingId ? <Field label={labels.floor} required><Select required value={form.floorId} onChange={event => { const level = structure.floors.find(item => String(item.id) === event.target.value); setForm({ ...form, floorId: event.target.value, floor: level ? String(level.number) : "" }); }}><option value="">—</option>{structure.floors.filter(item => String(item.buildingId) === form.buildingId).map(item => <option key={item.id} value={item.id}>{item.number}</option>)}</Select></Field> : null}
            <Field label={t("units.floor")} required>
              <Input type="number" min={-10} max={200} value={form.floor} readOnly={Boolean(form.floorId)} onChange={(event) => setForm({ ...form, floor: event.target.value })} required dir="ltr" />
            </Field>
            <Field label={t("units.area")} required>
              <Input type="number" min={10} max={100000} value={form.areaSqm} onChange={(event) => setForm({ ...form, areaSqm: event.target.value })} required dir="ltr" />
            </Field>
            <Field label={t("units.bedrooms")}>
              <Input type="number" min={0} max={30} value={form.bedrooms} onChange={(event) => setForm({ ...form, bedrooms: event.target.value })} dir="ltr" />
            </Field>
            <Field label={labels.bathrooms}><Input type="number" min={0} max={30} value={form.bathrooms} onChange={event => setForm({ ...form, bathrooms: event.target.value })} /></Field>
            <Field label={labels.type}><Input maxLength={80} value={form.unitType} onChange={event => setForm({ ...form, unitType: event.target.value })} /></Field>
            <Field label={t("units.price")}>
              <Input type="number" min={0.01} step="0.01" value={form.pricePerSqm} onChange={(event) => setForm({ ...form, pricePerSqm: event.target.value })} dir="ltr" />
            </Field>
            <Field label={t("common.status")}>
              <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as UnitRow["status"] })}>
                <option value="available">{t("units.status.available")}</option>
                <option value="unavailable">{t("units.status.unavailable")}</option>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label={`${t("common.description")} · ${locale.toUpperCase()}`}><Textarea maxLength={2000} value={form.description[locale]} onChange={event => setForm({ ...form, description: { ...form.description, [locale]: event.target.value } })} /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label={t("common.notes")}>
                <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} maxLength={2000} rows={3} />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t border-divider pt-5">
            <Button type="button" variant="outline" onClick={closeModal} disabled={saving}>{t("common.cancel")}</Button>
            <Button type="submit" variant="sage" disabled={saving}>{saving ? t("common.saving") : t("common.save")}</Button>
          </div>
        </form>
        {editing && hasPermission(user.role, "media:read") ? <UnitMediaEditor unitId={editing.id} projectId={editing.projectId} /> : null}
      </Modal>
    </div>
  );
}