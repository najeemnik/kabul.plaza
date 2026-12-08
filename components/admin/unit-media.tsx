"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/admin/client";
import { useAdminI18n } from "@/lib/admin/i18n";
import { useAdmin } from "./admin-provider";
import { Button, Field, Select } from "./ui";
type Media = { id: number; originalName: string | null; url: string };
type Entry = { id: number; mediaId: number; kind: string; url: string };
const copy = {
  fa: { title: "تصاویر و پلان واحد", image: "تصویر", plan: "پلان", select: "انتخاب از رسانه‌های پروژه", add: "اتصال", remove: "حذف اتصال", success: "ذخیره شد.", error: "عملیات ممکن نشد.", empty: "هیچ تصویری متصل نشده است." },
  en: { title: "Unit images and plans", image: "Image", plan: "Floor plan", select: "Choose project media", add: "Attach", remove: "Detach", success: "Saved.", error: "Operation failed.", empty: "No images attached." },
  ps: { title: "د واحد انځورونه او پلان", image: "انځور", plan: "پلان", select: "د پروژې رسنۍ وټاکئ", add: "نښلول", remove: "اړیکه لرې کول", success: "خوندي شو.", error: "عملیات ناکام شول.", empty: "انځور نه دی نښلول شوی." },
} as const;
export function UnitMediaEditor({ unitId, projectId }: { unitId: number; projectId: number }) {
  const { locale } = useAdminI18n(); const { notify } = useAdmin(); const l = copy[locale];
  const [media, setMedia] = useState<Media[]>([]); const [entries, setEntries] = useState<Entry[]>([]); const [selected, setSelected] = useState(""); const [kind, setKind] = useState("image"); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { const [library, attached] = await Promise.all([api<{ media: Media[] }>(`/api/admin/media?projectId=${projectId}&kind=image`), api<{ items: Entry[] }>(`/api/admin/unit-media?unitId=${unitId}`)]); setMedia(library.media); setEntries(attached.items); } catch { notify(l.error, "error"); } }, [unitId, projectId, notify, l.error]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);
  async function save(body: object) { setBusy(true); try { await api("/api/admin/unit-media", { method: "POST", body }); notify(l.success, "success"); await load(); } catch { notify(l.error, "error"); } finally { setBusy(false); } }
  return <section className="mt-5 space-y-3 border-t border-divider pt-5"><h3 className="text-sm font-bold">{l.title}</h3><div className="flex flex-wrap items-end gap-3"><Field label={l.select}><Select value={selected} onChange={e => setSelected(e.target.value)}><option value="">—</option>{media.map(item => <option key={item.id} value={item.id}>{item.originalName || item.url}</option>)}</Select></Field><Field label={l.title}><Select value={kind} onChange={e => setKind(e.target.value)}><option value="image">{l.image}</option><option value="plan">{l.plan}</option></Select></Field><Button type="button" disabled={!selected || busy} onClick={() => void save({ action: "add", unitId, mediaId: Number(selected), kind })}>{l.add}</Button></div>{entries.length ? <ul className="space-y-2 text-xs">{entries.map(item => <li className="flex flex-wrap items-center gap-2" key={item.id}><a href={item.url} target="_blank" rel="noreferrer" className="break-all underline">{item.kind === "plan" ? l.plan : l.image} · {item.mediaId}</a><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void save({ action: "remove", unitId, id: item.id })}>{l.remove}</Button></li>)}</ul> : <p className="text-xs">{l.empty}</p>}</section>;
}
