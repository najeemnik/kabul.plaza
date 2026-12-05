"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import type * as Leaflet from "leaflet";
import type { Project } from "@/data/projects";
import { useI18n } from "@/lib/i18n";
import { mapConfig } from "@/lib/map-config";
import { mapCopy } from "@/lib/map-copy";
import { statusLabel } from "@/lib/project-status";

// City centre for the initial map view only; this is not a project location.
const KABUL: [number, number] = [34.5553, 69.2075];
type MapState = "waiting" | "loading" | "ready" | "error" | "disabled";
function escapeHtml(text: string) { return text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!); }

export function ProjectMap({ projects, databaseAvailable }: { projects: Project[]; databaseAvailable: boolean }) {
  const { lang, t } = useI18n(); const c = mapCopy[lang];
  const config = mapConfig();
  const [state, setState] = useState<MapState>(config.enabled && config.valid ? "waiting" : "disabled");
  const [visible, setVisible] = useState(false); const [retryKey, setRetryKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const mapContainer = useRef<HTMLDivElement>(null); const wrapper = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null); const groupRef = useRef<Leaflet.LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const dataRef = useRef({ projects, lang });
  const selectable = projects.filter(project => project.coordinates);
  const selected = selectable.find(project => project.id === selectedId) ?? null;

  useEffect(() => {
    const node = wrapper.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) { const frame = requestAnimationFrame(() => setVisible(true)); return () => cancelAnimationFrame(frame); }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: "0px" });
    observer.observe(node); return () => observer.disconnect();
  }, []);

  const drawMarkers = useCallback(() => {
    const L = leafletRef.current; const layer = groupRef.current;
    if (!L || !layer) return;
    layer.clearLayers();
    const icon = L.divIcon({ className: "kp-map-pin", html: "<span></span>", iconSize: [28, 28], iconAnchor: [14, 28] });
    for (const project of dataRef.current.projects) {
      const coords = project.coordinates;
      if (!coords) continue;
      const name = project.name[dataRef.current.lang];
      const marker = L.marker([coords.latitude, coords.longitude], { icon, title: name, alt: name, keyboard: true })
        .on("click", () => setSelectedId(project.id)).addTo(layer);
      const element = marker.getElement();
      element?.setAttribute("aria-label", name);
      element?.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault(); event.stopPropagation(); setSelectedId(project.id);
        }
      });
    }
  }, []);
  useEffect(() => { dataRef.current = { projects, lang }; drawMarkers(); }, [projects, lang, drawMarkers]);

  useEffect(() => {
    if (!visible || !config.enabled || !config.valid || !mapContainer.current) return;
    let cancelled = false; let instance: Leaflet.Map | null = null; let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => setState("loading"));
    import("leaflet").then(L => {
      if (cancelled || !mapContainer.current) return;
      leafletRef.current = L;
      instance = L.map(mapContainer.current, { center: KABUL, zoom: 12, scrollWheelZoom: false, zoomControl: false, attributionControl: true });
      mapRef.current = instance;
      const attribution = `&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors${config.providerCredit ? ` · ${escapeHtml(config.providerCredit)}` : ""}`;
      const tile = L.tileLayer(config.template, { maxZoom: 19, attribution });
      let failed = false; let loaded = false;
      tile.on("tileerror", () => { if (!cancelled) { failed = true; setState("error"); } });
      tile.on("tileload", () => { loaded = true; if (!cancelled && !failed) setState("ready"); });
      tile.addTo(instance);
      groupRef.current = L.layerGroup().addTo(instance); drawMarkers();
      timer = setTimeout(() => { if (!cancelled && !loaded) setState("error"); }, 12000);
    }).catch(() => { if (!cancelled) setState("error"); });
    return () => { cancelled = true; cancelAnimationFrame(frame); if (timer) clearTimeout(timer); instance?.remove(); mapRef.current = null; groupRef.current = null; leafletRef.current = null; };
  }, [visible, retryKey, config.enabled, config.valid, config.template, config.providerCredit, drawMarkers]);

  function select(project: Project) {
    if (!project.coordinates) return;
    setSelectedId(project.id);
    mapRef.current?.setView([project.coordinates.latitude, project.coordinates.longitude], Math.max(mapRef.current.getZoom(), 14), { animate: false });
  }
  return <div ref={wrapper} className="overflow-hidden rounded-3xl border border-card-border bg-white">
    <div className="border-b border-divider px-5 py-4"><h3 className="flex items-center gap-2 text-sm font-bold text-slate-brand"><MapPin className="h-4 w-4 text-sage-brand" aria-hidden />{c.title}</h3><p className="mt-1 text-xs leading-5 text-ink-muted">{c.hint}</p></div>
    <div className="relative isolate"><div ref={mapContainer} role="region" aria-label={c.title} className="kp-map-container h-[340px] w-full sm:h-[420px]" />
      {state !== "disabled" && <div className="absolute end-3 top-3 z-[500] flex flex-col gap-1" dir="ltr"><button type="button" aria-label={c.zoomIn} disabled={state !== "ready"} onClick={() => mapRef.current?.zoomIn()} className="h-10 w-10 rounded bg-white text-xl font-bold text-slate-brand shadow disabled:opacity-50">+</button><button type="button" aria-label={c.zoomOut} disabled={state !== "ready"} onClick={() => mapRef.current?.zoomOut()} className="h-10 w-10 rounded bg-white text-xl font-bold text-slate-brand shadow disabled:opacity-50">−</button></div>}
      {(state === "waiting" || state === "loading") && <div role="status" className="pointer-events-none absolute inset-x-4 top-4 z-[450] w-fit rounded bg-white/95 px-3 py-2 text-xs text-slate-brand">{c.loading}</div>}
    </div>
    {(state === "error" || state === "disabled") && <div role="status" className="border-t border-divider bg-[#fff8ed] p-4 text-xs leading-6 text-slate-brand"><p>{state === "disabled" ? c.disabled : c.unavailable}</p>{state === "error" && <button type="button" onClick={() => setRetryKey(value => value + 1)} className="mt-2 font-bold underline">{c.retry}</button>}</div>}
    <p className="border-t border-divider px-5 py-3 text-[11px] leading-5 text-ink-muted">{c.privacy}</p>
    {selected ? <div className="flex gap-4 border-t border-divider bg-sage-surface p-4" aria-live="polite">{selected.image !== "/images/project-placeholder.svg" ? <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg"><Image src={selected.image} alt="" fill sizes="96px" unoptimized className="object-cover" /></div> : null}<div className="min-w-0"><p className="text-[10px] font-bold uppercase text-sage-brand">{c.selected}</p><h4 className="mt-1 text-sm font-bold text-slate-brand">{selected.name[lang]}</h4><p className="mt-1 text-xs text-ink-muted">{statusLabel(selected.status, t)} · {selected.location[lang]}</p><div className="mt-3 flex flex-wrap gap-3"><Link href={`/projects/${encodeURIComponent(selected.slug || selected.id)}?lang=${lang}`} className="text-xs font-bold text-sage-brand">{c.details} <ArrowUpRight className="inline h-3.5 w-3.5" /></Link><a href={`https://www.google.com/maps/dir/?api=1&destination=${selected.coordinates!.latitude}%2C${selected.coordinates!.longitude}`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-sage-brand">{c.directions} ↗</a></div></div></div> : null}
    <div className="border-t border-divider p-5"><h4 className="text-sm font-bold text-slate-brand">{c.list}</h4>{!databaseAvailable ? <p className="mt-3 text-xs text-ink-muted">{lang === "en" ? "Projects are temporarily unavailable." : lang === "fa" ? "دریافت پروژه‌ها در حال حاضر ممکن نیست." : "پروژې اوس ترلاسه کېدای نه شي."}</p> : !projects.length ? <p className="mt-3 text-xs text-ink-muted">{c.noMatch}</p> : <><ul className="mt-3 max-h-64 space-y-2 overflow-auto">{projects.map(project => <li key={project.id} className="flex items-center justify-between gap-3 rounded-xl border border-divider p-3 text-xs"><div className="min-w-0"><p className="font-bold text-slate-brand">{project.name[lang]}</p><p className="mt-1 text-ink-muted">{statusLabel(project.status, t)}{!project.coordinates ? ` · ${c.unverified}` : ""}</p></div>{project.coordinates ? <button type="button" onClick={() => select(project)} aria-pressed={selectedId === project.id} className="shrink-0 font-bold text-sage-brand underline">{c.show}</button> : <Link href={`/projects/${encodeURIComponent(project.slug || project.id)}?lang=${lang}`} className="shrink-0 font-bold text-sage-brand underline">{c.details}</Link>}</li>)}</ul>{!selectable.length ? <p className="mt-3 text-xs text-ink-muted">{c.noVerified}</p> : null}</>}</div>
  </div>;
}
