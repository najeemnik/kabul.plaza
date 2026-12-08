"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/admin/client";
import { useAdminI18n } from "@/lib/admin/i18n";
import { useAdmin } from "./admin-provider";
import { Button, Field, Input, Select } from "./ui";

type Structure = { buildings: { id: number; name: string }[]; floors: { id: number; buildingId: number; number: number }[] };
const copy = {
  fa: { title: "ساختمان‌ها و طبقات", building: "نام ساختمان", floor: "شماره طبقه", addBuilding: "ثبت ساختمان", addFloor: "ثبت طبقه", choose: "انتخاب ساختمان", ok: "ثبت شد", error: "ثبت یا دریافت اطلاعات ممکن نشد.", hint: "تنها ساختمان و طبقه تأییدشده را وارد کنید." },
  en: { title: "Buildings and floors", building: "Building name", floor: "Floor number", addBuilding: "Add building", addFloor: "Add floor", choose: "Choose building", ok: "Saved", error: "Unable to save or load structure.", hint: "Enter only verified buildings and floors." },
  ps: { title: "ودانۍ او پوړونه", building: "د ودانۍ نوم", floor: "د پوړ شمېره", addBuilding: "ودانۍ ثبتول", addFloor: "پوړ ثبتول", choose: "ودانۍ وټاکئ", ok: "ثبت شو", error: "معلومات ثبت یا ترلاسه نه شول.", hint: "یوازې تایید شوې ودانۍ او پوړونه ثبت کړئ." },
} as const;
export function InventoryStructure({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { locale } = useAdminI18n(); const { notify } = useAdmin(); const l = copy[locale];
  const [data, setData] = useState<Structure>({ buildings: [], floors: [] });
  const [name, setName] = useState(""); const [building, setBuilding] = useState(""); const [floor, setFloor] = useState(""); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setData(await api<Structure>(`/api/admin/inventory-structure?projectId=${encodeURIComponent(projectId)}`)); } catch { notify(l.error, "error"); } }, [projectId, notify, l.error]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);
  async function save(event: FormEvent, type: "building" | "floor") { event.preventDefault(); setBusy(true); try { await api("/api/admin/inventory-structure", { method: "POST", body: type === "building" ? { type, projectId: Number(projectId), name } : { type, buildingId: Number(building), number: Number(floor) } }); setName(""); setFloor(""); notify(l.ok, "success"); await load(); onChanged(); } catch { notify(l.error, "error"); } finally { setBusy(false); } }
  return <details className="mb-5 rounded-2xl border border-card-border bg-white p-4"><summary className="cursor-pointer font-bold text-slate-brand">{l.title}</summary><p className="mt-2 text-xs text-ink-muted">{l.hint}</p>
    <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={e => void save(e, "building")}><Field label={l.building}><Input value={name} required maxLength={120} onChange={e => setName(e.target.value)} /></Field><Button disabled={busy} type="submit">{l.addBuilding}</Button></form>
    <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={e => void save(e, "floor")}><Field label={l.choose}><Select value={building} required onChange={e => setBuilding(e.target.value)}><option value="">—</option>{data.buildings.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field><Field label={l.floor}><Input required type="number" min={-10} max={200} value={floor} onChange={e => setFloor(e.target.value)} /></Field><Button disabled={busy} type="submit">{l.addFloor}</Button></form>
    <ul className="mt-3 text-xs text-ink-secondary">{data.buildings.map(item => <li key={item.id}>{item.name}: {data.floors.filter(level => level.buildingId === item.id).map(level => level.number).join(", ") || "—"}</li>)}</ul>
  </details>;
}
