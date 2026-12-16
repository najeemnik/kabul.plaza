"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Building2,
  CircleHelp,
  ContactRound,
  ImageIcon,
  Images,
  Megaphone,
  Plus,
  Save,
  Share2,
  Trash2,
} from "lucide-react";
import { api, tError } from "@/lib/admin/client";
import { useAdminI18n, type AdminLocale } from "@/lib/admin/i18n";
import { hasPermission } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";
import { LocaleTabs } from "./forms";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  Textarea,
} from "./ui";

const CONTENT_KEYS = ["hero", "gallery", "company", "services", "contact", "social", "faq"] as const;
type ContentKey = (typeof CONTENT_KEYS)[number];
type Locale = AdminLocale;

type Slide = { title: string; subtitle: string; image: string; imageAlt?: string; ctaLabel: string; ctaHref: string };
type ContentValue = {
  slides: Slide[];
  title: string;
  body: string;
  highlights: { title: string; value: string }[];
  items: {
    title?: string;
    description?: string;
    platform?: string;
    url?: string;
    question?: string;
    answer?: string;
    image?: string;
    imageAlt?: string;
    caption?: string;
    category?: "exteriors" | "interiors" | "masterplan";
  }[];
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  hours: string;
};

type Entry = { value: ContentValue; published: boolean; exists: boolean };

interface ContentRow {
  key: ContentKey;
  locale: Locale;
  value: Partial<ContentValue>;
  published: boolean;
  updatedAt: string;
}

const KEY_ICONS = {
  hero: ImageIcon,
  gallery: Images,
  company: Building2,
  services: Megaphone,
  contact: ContactRound,
  social: Share2,
  faq: CircleHelp,
} as const;

function defaultValue(key: ContentKey): ContentValue {
  const base: ContentValue = {
    slides: [],
    title: "",
    body: "",
    highlights: [],
    items: [],
    phone: "",
    whatsapp: "",
    email: "",
    address: "",
    hours: "",
  };
  if (key === "hero") return { ...base, slides: [{ title: "", subtitle: "", image: "", imageAlt: "", ctaLabel: "", ctaHref: "" }] };
  return base;
}

function normalize(key: ContentKey, value?: Partial<ContentValue>): ContentValue {
  const base = defaultValue(key);
  return {
    ...base,
    ...value,
    slides: Array.isArray(value?.slides) ? value.slides : base.slides,
    highlights: Array.isArray(value?.highlights) ? value.highlights : [],
    items: Array.isArray(value?.items) ? value.items : [],
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function keyFor(key: ContentKey, locale: Locale) {
  return `${key}:${locale}`;
}

const emptyEntries = () => {
  const entries: Record<string, Entry> = {};
  for (const key of CONTENT_KEYS) {
    for (const locale of ["fa", "en", "ps"] as Locale[]) {
      entries[keyFor(key, locale)] = { value: defaultValue(key), published: false, exists: false };
    }
  }
  return entries;
};

export function ContentClient() {
  const { t } = useAdminI18n();
  const { notify, user } = useAdmin();
  const [entries, setEntries] = useState<Record<string, Entry>>(emptyEntries);
  const [activeKey, setActiveKey] = useState<ContentKey>("hero");
  const [locale, setLocale] = useState<Locale>("fa");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mediaLibrary, setMediaLibrary] = useState<
    { id: number; url: string; originalName: string | null }[]
  >([]);
  const canWrite = hasPermission(user.role, "content:write");
  const canPublish = hasPermission(user.role, "content:publish");
  const id = keyFor(activeKey, locale);
  const entry = entries[id];
  const value = entry.value;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<{ content: ContentRow[] }>("/api/admin/content");
      const next = emptyEntries();
      for (const row of result.content) {
        if (!CONTENT_KEYS.includes(row.key)) continue;
        next[keyFor(row.key, row.locale)] = {
          value: normalize(row.key, row.value),
          published: row.published,
          exists: true,
        };
      }
      setEntries(next);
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

  useEffect(() => {
    const controller = new AbortController();
    api<{ media: { id: number; url: string; originalName: string | null }[] }>(
      "/api/admin/media?kind=image",
      { signal: controller.signal },
    )
      .then((result) => setMediaLibrary(result.media))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  function patchValue(recipe: (draft: ContentValue) => void) {
    setEntries((current) => {
      const draft = clone(current[id]);
      recipe(draft.value);
      return { ...current, [id]: draft };
    });
  }

  function setPublished(published: boolean) {
    setEntries((current) => ({ ...current, [id]: { ...current[id], published } }));
  }

  async function save(event?: FormEvent, publishOverride?: boolean) {
    event?.preventDefault();
    setSaving(true);
    try {
      const published = publishOverride ?? entry.published;
      await api("/api/admin/content", {
        method: "PUT",
        body: { key: activeKey, locale, value, published },
      });
      setEntries((current) => ({
        ...current,
        [id]: { ...current[id], published, exists: true },
      }));
      notify(t("common.success"), "success");
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSaving(false);
    }
  }

  const labels: Record<ContentKey, string> = useMemo(
    () => ({
      hero: t("content.hero"),
      gallery: t("content.gallery"),
      company: t("content.company"),
      services: t("content.services"),
      contact: t("content.contact"),
      social: t("content.social"),
      faq: t("content.faq"),
    }),
    [t],
  );

  if (loading) return <LoadingBlock label={t("common.loading")} />;

  function addItem(item: ContentValue["items"][number]) {
    patchValue((draft) => {
      draft.items.push(item);
    });
  }
  function removeItem(index: number) {
    patchValue((draft) => {
      draft.items.splice(index, 1);
    });
  }

  let editor: ReactNode;
  if (activeKey === "hero") {
    editor = (
      <div className="space-y-4">
        {value.slides.map((slide, index) => (
          <Card key={index} className="p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-brand">
                {t("content.slide")} {index + 1}
              </h3>
              <button
                type="button"
                onClick={() =>
                  patchValue((draft) => {
                    draft.slides.splice(index, 1);
                  })
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                aria-label={t("common.delete")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t("common.title")} required>
                <Input value={slide.title} maxLength={200} onChange={(event) => patchValue((draft) => { draft.slides[index].title = event.target.value; })} />
              </Field>
              <Field label={t("common.image")}>
                <div className="space-y-2">
                  <Input
                    value={slide.image}
                    maxLength={1000}
                    dir="ltr"
                    placeholder="/images/… or /api/media/file/…"
                    onChange={(event) =>
                      patchValue((draft) => {
                        draft.slides[index].image = event.target.value;
                      })
                    }
                  />
                  {mediaLibrary.length ? (
                    <Select
                      aria-label={t("media.title")}
                      value=""
                      onChange={(event) => {
                        const url = event.target.value;
                        if (!url) return;
                        patchValue((draft) => {
                          draft.slides[index].image = url;
                        });
                      }}
                    >
                      <option value="">{t("media.title")}</option>
                      {mediaLibrary.map((item) => (
                        <option key={item.id} value={item.url}>
                          {item.originalName || item.url}
                        </option>
                      ))}
                    </Select>
                  ) : null}
                </div>
              </Field>
              <div className="md:col-span-2">
                <Field label={t("common.description")}>
                  <Textarea value={slide.subtitle} maxLength={600} onChange={(event) => patchValue((draft) => { draft.slides[index].subtitle = event.target.value; })} />
                </Field>
              </div>
              <div className="md:col-span-2">
                <Field label={t("content.imageAlt")}>
                  <Input value={slide.imageAlt ?? ""} maxLength={240} onChange={(event) => patchValue((draft) => { draft.slides[index].imageAlt = event.target.value; })} />
                </Field>
              </div>
              <Field label={t("content.ctaLabel")}>
                <Input value={slide.ctaLabel} maxLength={100} onChange={(event) => patchValue((draft) => { draft.slides[index].ctaLabel = event.target.value; })} />
              </Field>
              <Field label={t("content.ctaHref")}>
                <Input value={slide.ctaHref} maxLength={500} dir="ltr" placeholder="#communities" onChange={(event) => patchValue((draft) => { draft.slides[index].ctaHref = event.target.value; })} />
              </Field>
            </div>
          </Card>
        ))}
        <Button type="button" variant="outline" onClick={() => patchValue((draft) => { draft.slides.push({ title: "", subtitle: "", image: "", imageAlt: "", ctaLabel: "", ctaHref: "" }); })}>
          <Plus className="h-4 w-4" />{t("content.addSlide")}
        </Button>
      </div>
    );
  } else if (activeKey === "gallery") {
    editor = (
      <div className="space-y-4">
        <p className="text-xs leading-6 text-ink-muted">
          {t("content.galleryHint")}{" "}
          <a
            href="/admin/media"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-sage-brand underline underline-offset-4"
          >
            {t("media.title")}
          </a>
        </p>
        {value.items.map((item, index) => (
          <Card key={index} className="p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-brand">
                {t("media.image")} {index + 1}
              </h3>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => removeItem(index)}
                aria-label={t("common.delete")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t("common.image")} required>
                <div className="space-y-2">
                  <Input
                    value={item.image ?? ""}
                    maxLength={1000}
                    dir="ltr"
                    placeholder="/api/media/file/… or /images/…"
                    onChange={(event) =>
                      patchValue((draft) => {
                        draft.items[index].image = event.target.value;
                      })
                    }
                  />
                  {mediaLibrary.length ? (
                    <Select
                      aria-label={t("media.title")}
                      value=""
                      onChange={(event) => {
                        const url = event.target.value;
                        if (!url) return;
                        patchValue((draft) => {
                          draft.items[index].image = url;
                        });
                      }}
                    >
                      <option value="">{t("media.title")}</option>
                      {mediaLibrary.map((media) => (
                        <option key={media.id} value={media.url}>
                          {media.originalName || media.url}
                        </option>
                      ))}
                    </Select>
                  ) : null}
                </div>
              </Field>
              <Field label={t("content.category")}>
                <Select
                  value={item.category ?? "exteriors"}
                  onChange={(event) =>
                    patchValue((draft) => {
                      draft.items[index].category = event.target.value as
                        | "exteriors"
                        | "interiors"
                        | "masterplan";
                    })
                  }
                >
                  <option value="exteriors">{t("content.exteriors")}</option>
                  <option value="interiors">{t("content.interiors")}</option>
                  <option value="masterplan">{t("content.masterplan")}</option>
                </Select>
              </Field>
              <div className="md:col-span-2">
                <Field label={t("content.caption")}>
                  <Textarea
                    value={item.caption ?? ""}
                    maxLength={500}
                    rows={3}
                    onChange={(event) =>
                      patchValue((draft) => {
                        draft.items[index].caption = event.target.value;
                      })
                    }
                  />
                </Field>
              </div>
              <div className="md:col-span-2">
                <Field label={t("content.imageAlt")}>
                  <Input
                    value={item.imageAlt ?? ""}
                    maxLength={240}
                    onChange={(event) =>
                      patchValue((draft) => {
                        draft.items[index].imageAlt = event.target.value;
                      })
                    }
                  />
                </Field>
              </div>
            </div>
          </Card>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            addItem({ image: "", imageAlt: "", caption: "", category: "exteriors" })
          }
        >
          <Plus className="h-4 w-4" />
          {t("content.addGalleryImage")}
        </Button>
      </div>
    );
  } else if (activeKey === "company") {
    editor = (
      <div className="space-y-5">
        <Field label={t("common.title")}>
          <Input value={value.title} maxLength={240} onChange={(event) => patchValue((draft) => { draft.title = event.target.value; })} />
        </Field>
        <Field label={t("common.description")}>
          <Textarea value={value.body} maxLength={8000} rows={8} onChange={(event) => patchValue((draft) => { draft.body = event.target.value; })} />
        </Field>
        <div>
          <h3 className="mb-3 text-sm font-bold text-slate-brand">{t("content.highlights")}</h3>
          <div className="space-y-3">
            {value.highlights.map((highlight, index) => (
              <div key={index} className="grid gap-3 rounded-2xl border border-card-border p-3 sm:grid-cols-[1fr_1fr_auto]">
                <Input value={highlight.title} maxLength={180} placeholder={t("common.title")} onChange={(event) => patchValue((draft) => { draft.highlights[index].title = event.target.value; })} />
                <Input value={highlight.value} maxLength={180} placeholder={t("content.value")} onChange={(event) => patchValue((draft) => { draft.highlights[index].value = event.target.value; })} />
                <Button type="button" variant="danger" size="sm" onClick={() => patchValue((draft) => { draft.highlights.splice(index, 1); })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
          <Button type="button" variant="outline" className="mt-3" onClick={() => patchValue((draft) => { draft.highlights.push({ title: "", value: "" }); })}>
            <Plus className="h-4 w-4" />{t("content.addHighlight")}
          </Button>
        </div>
      </div>
    );
  } else if (activeKey === "services") {
    editor = (
      <div className="space-y-4">
        {value.items.map((item, index) => (
          <Card key={index} className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-brand">{t("content.servicesItems")} {index + 1}</h3>
              <Button type="button" variant="danger" size="sm" onClick={() => removeItem(index)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
            <div className="space-y-4">
              <Field label={t("common.title")} required>
                <Input value={item.title ?? ""} maxLength={200} onChange={(event) => patchValue((draft) => { draft.items[index].title = event.target.value; })} />
              </Field>
              <Field label={t("common.description")}>
                <Textarea value={item.description ?? ""} maxLength={1500} onChange={(event) => patchValue((draft) => { draft.items[index].description = event.target.value; })} />
              </Field>
            </div>
          </Card>
        ))}
        <Button type="button" variant="outline" onClick={() => addItem({ title: "", description: "" })}>
          <Plus className="h-4 w-4" />{t("content.addService")}
        </Button>
      </div>
    );
  } else if (activeKey === "contact") {
    editor = (
      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t("common.phone")}>
          <Input value={value.phone} maxLength={40} dir="ltr" onChange={(event) => patchValue((draft) => { draft.phone = event.target.value; })} />
        </Field>
        <Field label={t("content.whatsapp")}>
          <Input value={value.whatsapp} maxLength={40} dir="ltr" onChange={(event) => patchValue((draft) => { draft.whatsapp = event.target.value; })} />
        </Field>
        <Field label={t("common.email")}>
          <Input value={value.email} type="email" maxLength={200} dir="ltr" onChange={(event) => patchValue((draft) => { draft.email = event.target.value; })} />
        </Field>
        <Field label={t("content.hours")}>
          <Input value={value.hours} maxLength={300} onChange={(event) => patchValue((draft) => { draft.hours = event.target.value; })} />
        </Field>
        <div className="md:col-span-2">
          <Field label={t("common.address")}>
            <Textarea value={value.address} maxLength={500} onChange={(event) => patchValue((draft) => { draft.address = event.target.value; })} />
          </Field>
        </div>
      </div>
    );
  } else if (activeKey === "social") {
    editor = (
      <div className="space-y-4">
        {value.items.map((item, index) => (
          <div key={index} className="grid gap-3 rounded-2xl border border-card-border p-4 sm:grid-cols-[0.7fr_1.3fr_auto]">
            <Field label={t("content.platform")}>
              <Input value={item.platform ?? ""} maxLength={60} onChange={(event) => patchValue((draft) => { draft.items[index].platform = event.target.value; })} />
            </Field>
            <Field label="URL">
              <Input value={item.url ?? ""} type="url" maxLength={1000} dir="ltr" placeholder="https://…" onChange={(event) => patchValue((draft) => { draft.items[index].url = event.target.value; })} />
            </Field>
            <Button type="button" variant="danger" size="sm" className="self-end" onClick={() => removeItem(index)}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => addItem({ platform: "", url: "" })}>
          <Plus className="h-4 w-4" />{t("content.addSocial")}
        </Button>
      </div>
    );
  } else {
    editor = (
      <div className="space-y-4">
        {value.items.map((item, index) => (
          <Card key={index} className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-brand">{t("content.question")} {index + 1}</h3>
              <Button type="button" variant="danger" size="sm" onClick={() => removeItem(index)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
            <div className="space-y-4">
              <Field label={t("content.question")} required>
                <Input value={item.question ?? ""} maxLength={400} onChange={(event) => patchValue((draft) => { draft.items[index].question = event.target.value; })} />
              </Field>
              <Field label={t("content.answer")} required>
                <Textarea value={item.answer ?? ""} maxLength={3000} onChange={(event) => patchValue((draft) => { draft.items[index].answer = event.target.value; })} />
              </Field>
            </div>
          </Card>
        ))}
        <Button type="button" variant="outline" onClick={() => addItem({ question: "", answer: "" })}>
          <Plus className="h-4 w-4" />{t("content.addFaq")}
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("content.title")} subtitle={t("content.subtitle")} />
      <div className="grid gap-5 xl:grid-cols-[250px_1fr]">
        <Card className="h-fit p-3">
          <div className="space-y-1">
            {CONTENT_KEYS.map((key) => {
              const Icon = KEY_ICONS[key];
              const active = key === activeKey;
              const localizedStates = (["fa", "en", "ps"] as Locale[]).map((code) => entries[keyFor(key, code)]);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveKey(key)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-start text-sm font-semibold transition-colors ${
                    active ? "bg-sage-tint text-sage-dark" : "text-ink-secondary hover:bg-limestone"
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? "text-sage-brand" : "text-ink-muted"}`} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{labels[key]}</span>
                  <span className="flex gap-1" aria-hidden>
                    {localizedStates.map((state, index) => (
                      <span
                        key={index}
                        className={`h-1.5 w-1.5 rounded-full ${state.exists ? (state.published ? "bg-sage-brand" : "bg-amber-500") : "bg-card-border"}`}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="min-w-0 p-4 md:p-6">
          <form onSubmit={save}>
            <div className="mb-6 flex flex-col gap-4 border-b border-divider pb-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-brand">{labels[activeKey]}</h2>
                  <Badge tone={entry.exists ? (entry.published ? "green" : "slate") : "amber"}>
                    {entry.exists ? (entry.published ? t("common.published") : t("common.unpublished")) : t("common.draft")}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-ink-muted">{t("content.locale")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <LocaleTabs value={locale} onChange={setLocale} />
                <Checkbox
                  label={t("content.published")}
                  checked={entry.published}
                  disabled={!canPublish}
                  onChange={setPublished}
                />
              </div>
            </div>

            {editor}

            {canWrite ? (
              <div className="mt-7 flex flex-col-reverse gap-3 border-t border-divider pt-5 sm:flex-row sm:justify-end">
                {canPublish && entry.exists && entry.published ? (
                  <Button type="button" variant="outline" disabled={saving} onClick={() => void save(undefined, false)}>
                    {t("common.unpublish")}
                  </Button>
                ) : null}
                <Button type="submit" variant="sage" disabled={saving}>
                  <Save className="h-4 w-4" aria-hidden />
                  {saving ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            ) : (
              <div className="mt-6"><EmptyState title={t("common.noAccess")} /></div>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}