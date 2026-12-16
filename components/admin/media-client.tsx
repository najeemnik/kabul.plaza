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
  Pencil,
  RefreshCw,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { api, tError } from "@/lib/admin/client";
import { useAdminI18n, type AdminLocale } from "@/lib/admin/i18n";
import { hasPermission } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";
import { LocaleTabs, type LocalizedValue } from "./forms";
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
  width: number | null;
  height: number | null;
  alt: LocalizedValue;
  sortOrder: number;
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
  const [replacingId, setReplacingId] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState<LocalizedValue>(emptyAlt);
  const [altLocale, setAltLocale] = useState<AdminLocale>("fa");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [editing, setEditing] = useState<MediaRow | null>(null);
  const [editAlt, setEditAlt] = useState<LocalizedValue>(emptyAlt);
  const [editProjectId, setEditProjectId] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<MediaRow | null>(null);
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
      await api("/api/admin/media", { method: "POST", formData: form });
      notify(t("common.created"), "success");
      setFile(null);
      setAlt(emptyAlt());
      if (fileInput.current) fileInput.current.value = "";
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setUploading(false);
    }
  }

  function chooseReplacement(item: MediaRow) {
    replaceTarget.current = item;
    if (replaceInput.current) {
      replaceInput.current.accept =
        item.kind === "image"
          ? "image/jpeg,image/png,image/webp"
          : "video/mp4,video/webm";
      replaceInput.current.value = "";
      replaceInput.current.click();
    }
  }

  async function replaceMedia(fileToUpload: File | undefined) {
    const target = replaceTarget.current;
    if (!fileToUpload || !target) return;
    setReplacingId(target.id);
    try {
      const form = new FormData();
      form.set("file", fileToUpload);
      await api(`/api/admin/media/${target.id}`, {
        method: "PUT",
        formData: form,
      });
      notify(t("common.updated"), "success");
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setReplacingId(null);
      replaceTarget.current = null;
      if (replaceInput.current) replaceInput.current.value = "";
    }
  }

  function editDetails(item: MediaRow) {
    setEditing(item);
    setEditAlt({ ...emptyAlt(), ...item.alt });
    setEditProjectId(item.projectId ? String(item.projectId) : "");
  }

  async function saveDetails(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      await api(`/api/admin/media/${editing.id}`, {
        method: "PATCH",
        body: {
          alt: editAlt,
          projectId: editProjectId ? Number(editProjectId) : null,
        },
      });
      notify(t("common.updated"), "success");
      setEditing(null);
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSavingEdit(false);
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
        },
      });
      notify(t("common.created"), "success");
      setLinkUrl("");
      setAlt(emptyAlt());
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

      <input
        ref={replaceInput}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => void replaceMedia(event.target.files?.[0])}
      />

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
            <Button variant="outline" onClick={() => setLinkOpen(true)}>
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
                <span className="mt-1 max-w-xl text-[10px] leading-5 text-ink-muted">
                  {t("media.optimization")}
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
                </div>
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <p className="truncate text-xs font-bold text-slate-brand" dir="ltr">
                    {item.originalName || item.url}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    {formatBytes(item.sizeBytes)} · {item.source}
                    {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {canWrite ? (
                    <>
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
                        onClick={() => editDetails(item)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-secondary hover:border-sage-brand hover:text-sage-brand"
                        aria-label={t("common.edit")}
                        title={t("common.edit")}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => chooseReplacement(item)}
                        disabled={replacingId === item.id}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-card-border px-2.5 text-[11px] font-semibold text-ink-secondary hover:border-sage-brand hover:text-sage-brand disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${replacingId === item.id ? "animate-spin" : ""}`}
                          aria-hidden
                        />
                        {t("media.replace")}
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

      <Modal
        open={Boolean(editing)}
        onClose={() => !savingEdit && setEditing(null)}
        title={t("common.edit")}
        size="md"
      >
        <form onSubmit={saveDetails} className="space-y-5">
          <Field label={t("common.project")}>
            <Select
              value={editProjectId}
              onChange={(event) => setEditProjectId(event.target.value)}
            >
              <option value="">{t("media.projectOptional")}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.code} · {localized(project.name, locale)}
                </option>
              ))}
            </Select>
          </Field>
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-ink-secondary">
                {t("media.alt")}
              </span>
              <LocaleTabs value={altLocale} onChange={setAltLocale} />
            </div>
            <Input
              value={editAlt[altLocale]}
              maxLength={240}
              dir={altLocale === "en" ? "ltr" : "rtl"}
              onChange={(event) =>
                setEditAlt({ ...editAlt, [altLocale]: event.target.value })
              }
              placeholder={`${t("media.alt")} · ${altLocale.toUpperCase()}`}
            />
          </div>
          <div className="flex justify-end gap-3 border-t border-divider pt-5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(null)}
              disabled={savingEdit}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="sage" disabled={savingEdit}>
              {savingEdit ? t("common.saving") : t("common.save")}
            </Button>
          </div>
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