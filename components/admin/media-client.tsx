"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Film,
  ImageIcon,
  Link2,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { api, tError } from "@/lib/admin/client";
import { useAdminI18n, type AdminLocale } from "@/lib/admin/i18n";
import { galleryCopy } from "@/lib/gallery-copy";
import { mediaCategories, type MediaCategory } from "@/lib/gallery-types";
import { hasPermission } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";
import { LocaleTabs, type LocalizedValue } from "./forms";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from "./ui";

interface ProjectOption {
  id: number;
  code: string;
  name: LocalizedValue;
}

interface MediaRow {
  id: number;
  projectId: number | null;
  kind: "image" | "video";
  source: "upload" | "link";
  url: string;
  thumbnailUrl: string | null;
  originalName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  alt: LocalizedValue;
  sortOrder: number;
  category: MediaCategory;
  credit: string;
  posterMediaId: number | null;
  approved: boolean;
  isCover: boolean;
  createdAt: string;
}

const emptyAlt = (): LocalizedValue => ({ fa: "", en: "", ps: "" });

function localized(value: LocalizedValue, locale: AdminLocale) {
  return value[locale] || value.en || value.fa || value.ps;
}

function formatBytes(value: number | null) {
  if (!value) return "—";
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export function MediaClient() {
  const { t, locale } = useAdminI18n();
  const { notify, user } = useAdmin();
  const params = useSearchParams();
  const [items, setItems] = useState<MediaRow[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectId, setProjectId] = useState(params.get("projectId") || "");
  const [kind, setKind] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState<LocalizedValue>(emptyAlt);
  const [altLocale, setAltLocale] = useState<AdminLocale>("fa");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [approveNew, setApproveNew] = useState(false);
  const [approveLink, setApproveLink] = useState(false);
  const [editing, setEditing] = useState<MediaRow | null>(null);
  const [draft, setDraft] = useState({ projectId: "", category: "other" as MediaCategory, credit: "", alt: emptyAlt(), posterMediaId: "", approved: false });
  const [posterOptions, setPosterOptions] = useState<MediaRow[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const gc = galleryCopy[locale];
  const fileInput = useRef<HTMLInputElement>(null);
  const canWrite = hasPermission(user.role, "media:write");
  const canDelete = hasPermission(user.role, "media:delete");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const search = new URLSearchParams();
      if (projectId) search.set("projectId", projectId);
      if (kind) search.set("kind", kind);
      const result = await api<{ media: MediaRow[] }>(`/api/admin/media?${search}`);
      setItems(result.media);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setLoading(false);
    }
  }, [kind, notify, projectId, t]);

  const loadProjects = useCallback(async () => {
    try {
      const result = await api<{ projects: ProjectOption[] }>("/api/admin/projects");
      setProjects(result.projects);
    } catch {
      // The library remains usable when optional project metadata is unavailable.
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadProjects(), 0);
    return () => window.clearTimeout(timer);
  }, [loadProjects]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const ordered = useMemo(
    () => [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
    [items],
  );

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      if (projectId) form.set("projectId", projectId);
      form.set("alt", JSON.stringify(alt));
      form.set("approved", String(approveNew));
      await api("/api/admin/media", { method: "POST", formData: form });
      notify(t("common.created"), "success");
      setFile(null);
      setAlt(emptyAlt()); setApproveNew(false);
      if (fileInput.current) fileInput.current.value = "";
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setUploading(false);
    }
  }

  async function addVideoLink(event: FormEvent) {
    event.preventDefault();
    setSavingLink(true);
    try {
      await api("/api/admin/media", {
        method: "POST",
        body: {
          kind: "video",
          url: linkUrl,
          projectId: projectId ? Number(projectId) : null,
          alt,
          approved: approveLink,
        },
      });
      notify(t("common.created"), "success");
      setLinkUrl("");
      setAlt(emptyAlt()); setApproveLink(false);
      setLinkOpen(false);
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSavingLink(false);
    }
  }

  async function patch(item: MediaRow, body: Record<string, unknown>, message: string) {
    try {
      await api(`/api/admin/media/${item.id}`, { method: "PATCH", body });
      notify(message, "success");
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    }
  }

  async function loadPosters(id: string) {
    setPosterOptions([]);
    if (!id) return;
    try { const result = await api<{ media: MediaRow[] }>(`/api/admin/media?projectId=${encodeURIComponent(id)}&kind=image`); setPosterOptions(result.media.filter(row => row.source === "upload")); } catch { setPosterOptions([]); }
  }
  function openEdit(item: MediaRow) {
    setEditing(item); setAltLocale("fa");
    const id = item.projectId ? String(item.projectId) : "";
    setDraft({ projectId: id, category: item.category, credit: item.credit, alt: item.alt, posterMediaId: item.posterMediaId ? String(item.posterMediaId) : "", approved: item.approved });
    void loadPosters(id);
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault(); if (!editing) return; setSavingEdit(true);
    try {
      await api(`/api/admin/media/${editing.id}`, { method: "PATCH", body: { projectId: draft.projectId ? Number(draft.projectId) : null, category: draft.category, credit: draft.credit, alt: draft.alt, approved: draft.approved, posterMediaId: editing.kind === "video" && draft.posterMediaId ? Number(draft.posterMediaId) : null } });
      notify(t("common.updated"), "success"); setEditing(null); await load();
    } catch (error) { notify(tError(error, t as never), "error"); } finally { setSavingEdit(false); }
  }

  async function remove(item: MediaRow) {
    if (!window.confirm(t("media.deleteConfirm"))) return;
    try {
      await api(`/api/admin/media/${item.id}`, { method: "DELETE", body: {} });
      notify(t("common.deleted"), "success");
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    }
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    [next[index], next[target]] = [next[target], next[index]];
    const payload = next.map((item, sortOrder) => ({ id: item.id, sortOrder }));
    setItems(next.map((item, sortOrder) => ({ ...item, sortOrder })));
    try {
      await api("/api/admin/media/reorder", {
        method: "POST",
        body: { projectId: projectId ? Number(projectId) : null, items: payload },
      });
      notify(t("common.updated"), "success");
    } catch (error) {
      notify(tError(error, t as never), "error");
      await load();
    }
  }

  return (
    <div>
      <PageHeader title={t("media.title")} subtitle={t("media.subtitle")} />

      <Card className="mb-5 p-4 md:p-5">
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <Field label={t("common.project")}>
            <Select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
              <option value="">{t("media.projectOptional")}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.code} · {localized(project.name, locale)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("common.type")}>
            <Select value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="">{t("common.all")}</option>
              <option value="image">{t("media.image")}</option>
              <option value="video">{t("common.video")}</option>
            </Select>
          </Field>
          {canWrite ? (
            <Button variant="outline" onClick={() => { setApproveLink(false); setLinkOpen(true); }}>
              <Link2 className="h-4 w-4" aria-hidden />
              {t("media.addVideoLink")}
            </Button>
          ) : null}
        </div>
      </Card>

      {canWrite ? (
        <Card className="mb-6 p-4 md:p-5">
          <form onSubmit={upload} className="space-y-4">
            <div className="flex flex-col gap-4 md:flex-row md:items-center">
              <label className="flex min-h-28 flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-sage-border bg-sage-surface px-5 py-6 text-center transition-colors hover:border-sage-brand hover:bg-sage-tint">
                <UploadCloud className="h-7 w-7 text-sage-brand" aria-hidden />
                <span className="mt-2 text-sm font-bold text-slate-brand">
                  {file ? file.name : t("media.upload")}
                </span>
                <span className="mt-1 text-[11px] text-ink-muted">
                  {file ? formatBytes(file.size) : t("media.drop")} · 10 MB / 80 MB
                </span>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  className="sr-only"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </label>
              <Button type="submit" variant="sage" disabled={!file || uploading} className="md:self-stretch">
                <UploadCloud className="h-4 w-4" aria-hidden />
                {uploading ? t("common.uploading") : t("common.upload")}
              </Button>
            </div>
            <div><Checkbox label={gc.approved} checked={approveNew} onChange={setApproveNew} /><p className="mt-2 text-xs text-ink-muted">{gc.approveHelp}</p></div>
            <div className="rounded-2xl bg-panel p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-ink-secondary">{t("media.alt")}</span>
                <LocaleTabs value={altLocale} onChange={setAltLocale} />
              </div>
              <Input
                value={alt[altLocale]}
                maxLength={240}
                dir={altLocale === "en" ? "ltr" : "rtl"}
                onChange={(event) => setAlt({ ...alt, [altLocale]: event.target.value })}
                placeholder={`${t("media.alt")} · ${altLocale.toUpperCase()}`}
              />
            </div>
          </form>
        </Card>
      ) : null}

      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs text-ink-muted">{t("media.reorderHint")}</p>
        <Badge tone="slate">{ordered.length}</Badge>
      </div>

      {loading ? (
        <LoadingBlock label={t("common.loading")} />
      ) : ordered.length === 0 ? (
        <EmptyState title={t("media.noMedia")} icon={<ImageIcon className="h-7 w-7" />} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {ordered.map((item, index) => (
            <Card key={item.id} className="overflow-hidden">
              <div className="relative aspect-[4/3] bg-limestone">
                {item.kind === "image" ? (
                  <Image
                    src={item.thumbnailUrl || item.url}
                    alt={localized(item.alt, locale)}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                    className="object-cover"
                  />
                ) : item.thumbnailUrl ? (
                  <Image src={item.thumbnailUrl} alt="" fill unoptimized className="object-cover" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-brand text-white/75">
                    <Film className="h-10 w-10" aria-hidden />
                    <span className="text-xs font-semibold">
                      {item.source === "link" ? t("media.videoLink") : t("media.videoFile")}
                    </span>
                  </div>
                )}
                <div className="absolute start-3 top-3 flex flex-wrap gap-1.5">
                  <Badge tone={item.kind === "image" ? "sage" : "sky"}>
                    {item.kind === "image" ? t("media.image") : t("common.video")}
                  </Badge>
                  {item.isCover ? <Badge tone="amber">{t("common.cover")}</Badge> : null}
                  {item.approved ? <Badge tone="sage">{gc.approved}</Badge> : null}
                </div>
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <p className="truncate text-xs font-bold text-slate-brand" dir="ltr">
                    {item.originalName || item.url}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    {formatBytes(item.sizeBytes)} · {item.source}
                  </p>
                </div>
                <p className="text-xs text-ink-muted">{gc[item.category]}{item.credit ? ` · ${item.credit}` : ""}</p>
                <div className="flex flex-wrap gap-1.5">
                  {canWrite ? (
                    <>
                      <button type="button" onClick={() => openEdit(item)} className="inline-flex h-8 items-center rounded-lg border border-card-border px-2.5 text-[11px] font-semibold text-ink-secondary">{gc.edit}</button>
                      <button
                        type="button"
                        onClick={() => void move(index, -1)}
                        disabled={index === 0}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand disabled:opacity-35"
                        aria-label={t("common.previous")}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => void move(index, 1)}
                        disabled={index === ordered.length - 1}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand disabled:opacity-35"
                        aria-label={t("common.next")}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => void patch(item, { isCover: true, projectId: item.projectId }, t("common.updated"))}
                        disabled={!item.projectId || item.kind !== "image"}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-card-border px-2.5 text-[11px] font-semibold text-ink-secondary hover:border-sage-brand hover:text-sage-brand disabled:opacity-35"
                      >
                        <Star className="h-3.5 w-3.5" aria-hidden />
                        {t("common.setCover")}
                      </button>
                    </>
                  ) : null}
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand"
                    aria-label={t("common.view")}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                  {canDelete ? (
                    <button
                      type="button"
                      onClick={() => void remove(item)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      aria-label={t("common.delete")}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => !savingEdit && setEditing(null)} title={gc.edit} size="md">
        <form onSubmit={saveEdit} className="space-y-4">
          <Field label={gc.project}><Select value={draft.projectId} onChange={event => { const id = event.target.value; setDraft({ ...draft, projectId: id, posterMediaId: "" }); void loadPosters(id); }}><option value="">{t("media.projectOptional")}</option>{projects.map(project => <option key={project.id} value={project.id}>{project.code} · {localized(project.name, locale)}</option>)}</Select></Field>
          <Field label={gc.category}><Select value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value as MediaCategory })}>{mediaCategories.map(category => <option key={category} value={category}>{gc[category]}</option>)}</Select></Field>
          {editing?.kind === "video" && <Field label={gc.poster}><Select value={draft.posterMediaId} onChange={event => setDraft({ ...draft, posterMediaId: event.target.value })}><option value="">{gc.noPoster}</option>{posterOptions.map(item => <option key={item.id} value={item.id}>{item.originalName || item.id} · {localized(item.alt, locale)}</option>)}</Select></Field>}
          <div><Checkbox label={gc.approved} checked={draft.approved} onChange={approved => setDraft({ ...draft, approved })} /><p className="mt-2 text-xs text-ink-muted">{gc.approveHelp}</p></div>
          <Field label={gc.creditHint}><Input value={draft.credit} maxLength={500} onChange={event => setDraft({ ...draft, credit: event.target.value })} /></Field>
          <div><div className="mb-2 flex items-center justify-between gap-3"><span className="text-xs font-semibold text-ink-secondary">{gc.imageAlt}</span><LocaleTabs value={altLocale} onChange={setAltLocale} /></div><Input aria-label={`${gc.imageAlt} ${altLocale}`} value={draft.alt[altLocale]} maxLength={240} dir={altLocale === "en" ? "ltr" : "rtl"} onChange={event => setDraft({ ...draft, alt: { ...draft.alt, [altLocale]: event.target.value } })} /></div>
          <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={() => setEditing(null)} disabled={savingEdit}>{t("common.cancel")}</Button><Button type="submit" variant="sage" disabled={savingEdit}>{savingEdit ? t("common.saving") : gc.save}</Button></div>
        </form>
      </Modal>
      <Modal open={linkOpen} onClose={() => !savingLink && setLinkOpen(false)} title={t("media.addVideoLink")} size="md">
        <form onSubmit={addVideoLink} className="space-y-5">
          <Field label={t("media.url")} required>
            <Input
              type="url"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder="https://…"
              pattern="https://.*"
              required
              dir="ltr"
            />
          </Field>
          <div><Checkbox label={gc.approved} checked={approveLink} onChange={setApproveLink} /><p className="mt-2 text-xs text-ink-muted">{gc.approveHelp}</p></div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-ink-secondary">{t("media.alt")}</span>
            <LocaleTabs value={altLocale} onChange={setAltLocale} />
          </div>
          <Textarea
            value={alt[altLocale]}
            maxLength={240}
            dir={altLocale === "en" ? "ltr" : "rtl"}
            onChange={(event) => setAlt({ ...alt, [altLocale]: event.target.value })}
          />
          <div className="flex justify-end gap-3 border-t border-divider pt-5">
            <Button type="button" variant="outline" onClick={() => setLinkOpen(false)} disabled={savingLink}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="sage" disabled={savingLink}>
              {savingLink ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}