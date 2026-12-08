"use client";

import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Play, X, ZoomIn, ZoomOut } from "lucide-react";
import type { Project } from "@/data/projects";
import { mediaCategories, type GalleryMedia, type MediaCategory } from "@/lib/gallery-types";
import { galleryCopy } from "@/lib/gallery-copy";
import { useI18n } from "@/lib/i18n";

type Entry = GalleryMedia & { projectId: string; projectName: string };
function Lightbox({ item, index, total, close, move }: { item: Entry; index: number; total: number; close: () => void; move: (step: number) => void }) {
  const { lang } = useI18n(); const c = galleryCopy[lang];
  const ref = useRef<HTMLDivElement>(null); const closeRef = useRef<HTMLButtonElement>(null); const touch = useRef<number | null>(null);
  const [zoomItem, setZoomItem] = useState<number | null>(null); const [failedItem, setFailedItem] = useState<number | null>(null);
  const zoom = zoomItem === item.id; const failed = failedItem === item.id;
  useEffect(() => { const previous = document.activeElement as HTMLElement | null; const old = document.body.style.overflow; document.body.style.overflow = "hidden"; closeRef.current?.focus(); return () => { document.body.style.overflow = old; previous?.focus(); }; }, []);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
      if (event.target instanceof HTMLVideoElement) return;
      if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
      if (event.key === "Tab") {
        const nodes = [...(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],video[controls]') ?? [])];
        if (!nodes.length) return;
        const current = nodes.indexOf(document.activeElement as HTMLElement);
        if (event.shiftKey && current <= 0) { event.preventDefault(); nodes[nodes.length - 1].focus(); }
        else if (!event.shiftKey && (current === -1 || current === nodes.length - 1)) { event.preventDefault(); nodes[0].focus(); }
      }
    };
    window.addEventListener("keydown", handler); return () => window.removeEventListener("keydown", handler);
  }, [close, move]);
  const text = item.alt[lang] || item.projectName;
  function endTouch(e: TouchEvent) { const start = touch.current; touch.current = null; if (item.kind === "image" && !zoom && start !== null && Math.abs(e.changedTouches[0].clientX - start) > 60) move(e.changedTouches[0].clientX < start ? 1 : -1); }
  return <div ref={ref} data-gallery-modal role="dialog" aria-modal="true" aria-label={c.open} className="fixed inset-0 z-[110] flex flex-col bg-[#101c1a]/[.97] text-white">
    <div className="flex min-h-16 items-center justify-between gap-3 border-b border-white/20 px-4 md:px-8"><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.projectName}</p><p className="text-xs text-white/70">{c[item.category]} · {index + 1} / {total}</p></div><div className="flex items-center gap-2">{item.kind === "image" && <button type="button" onClick={() => setZoomItem(zoom ? null : item.id)} aria-label={zoom ? c.unzoom : c.zoom} aria-pressed={zoom} className="rounded-full p-3 hover:bg-white/15">{zoom ? <ZoomOut /> : <ZoomIn />}</button>}<button ref={closeRef} type="button" onClick={close} aria-label={c.close} className="rounded-full p-3 hover:bg-white/15"><X /></button></div></div>
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto px-12 py-4" onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={endTouch}>
      <button type="button" onClick={() => move(-1)} aria-label={c.previous} className="absolute start-2 top-1/2 z-10 rounded-full bg-black/50 p-3 hover:bg-white/20"><ArrowLeft className="rtl:rotate-180" /></button>
      {item.kind === "image" ? failed ? <p role="status">{c.mediaError}</p> : <div className={`flex h-full w-full items-center justify-center ${zoom ? "overflow-auto" : ""}`}><Image src={item.url} alt={text} width={item.width || 1600} height={item.height || 1000} unoptimized onError={() => setFailedItem(item.id)} className={zoom ? "max-w-none w-[200%] h-auto self-start" : "max-h-full w-auto max-w-full object-contain"} /></div> : <div className="w-full max-w-5xl">{failed && <p role="status" className="mb-3 text-center">{c.failed} <a href={item.url} target="_blank" rel="noopener noreferrer" className="underline">{c.download}</a></p>}<video key={item.id} controls playsInline preload="none" poster={item.posterUrl || undefined} aria-label={text} onError={() => setFailedItem(item.id)} className="max-h-[70vh] w-full bg-black"><source src={item.url} />{c.fallback}</video></div>}
      <button type="button" onClick={() => move(1)} aria-label={c.next} className="absolute end-2 top-1/2 z-10 rounded-full bg-black/50 p-3 hover:bg-white/20"><ArrowRight className="rtl:rotate-180" /></button>
    </div><div aria-live="polite" className="border-t border-white/20 px-5 py-3 text-center text-xs leading-5"><p>{text}</p>{item.credit && <p className="text-white/70">{c.credit}: {item.credit}</p>}{item.kind === "video" && item.posterCredit && <p className="text-white/70">{c.posterCredit}: {item.posterCredit}</p>}</div>
  </div>;
}

function GalleryThumbnail({ item, alt }: { item: Entry; alt: string }) {
  const source = item.kind === "image" ? item.thumbnailUrl || item.url : item.posterUrl;
  if (!source) return <div className="flex h-full items-center justify-center bg-slate-brand text-white"><Play className="h-10 w-10" /></div>;
  const width = item.width, height = item.height;
  const thumbWidth = width && height ? Math.max(1, Math.round(width * Math.min(1, 640 / Math.max(width, height)))) : null;
  const srcSet = item.kind === "image" && item.thumbnailUrl && width && thumbWidth && thumbWidth < width ? `${item.thumbnailUrl} ${thumbWidth}w, ${item.url} ${width}w` : undefined;
  // Uploads are already resized and encoded as WebP; using explicit existing variants avoids Next's remote fetch optimizer.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={source} srcSet={srcSet} sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw" alt={alt} loading="lazy" decoding="async" onError={event => { event.currentTarget.style.visibility = "hidden"; }} className="absolute inset-0 h-full w-full object-cover transition-transform motion-safe:group-hover:scale-105" />;
}

export function AdvancedGallery({ projects, showProjects = true }: { projects: Project[]; showProjects?: boolean }) {
  const { lang } = useI18n(); const c = galleryCopy[lang];
  const [project, setProject] = useState(""); const [category, setCategory] = useState<MediaCategory | "">(""); const [layout, setLayout] = useState<"grid" | "masonry">("grid"); const [limit, setLimit] = useState(24); const [selected, setSelected] = useState<number | null>(null);
  const entries = useMemo(() => projects.flatMap(p => (p.media ?? []).map(item => ({ ...item, projectId: p.id, projectName: p.name[lang] }))), [projects, lang]);
  const filtered = entries.filter(item => (!project || item.projectId === project) && (!category || item.category === category));
  const index = filtered.findIndex(item => item.id === selected); const current = index >= 0 ? filtered[index] : null;
  const close = () => setSelected(null);
  const move = (step: number) => { if (filtered.length) setSelected(filtered[(index + step + filtered.length) % filtered.length].id); };
  return <div>
    <div className="mt-7 flex flex-wrap items-end gap-3"><label className="min-w-40 flex-1 text-xs font-bold text-ink-secondary">{c.project}<select aria-label={c.project} value={project} onChange={e => { setProject(e.target.value); setLimit(24); setSelected(null); }} disabled={!showProjects} className="mt-2 block w-full rounded-lg border border-card-border bg-white px-3 py-2.5 text-sm disabled:opacity-60"><option value="">{showProjects ? c.all : projects[0]?.name[lang]}</option>{showProjects && projects.map(p => <option key={p.id} value={p.id}>{p.name[lang]}</option>)}</select></label><label className="min-w-40 flex-1 text-xs font-bold text-ink-secondary">{c.category}<select aria-label={c.category} value={category} onChange={e => { setCategory(e.target.value as MediaCategory | ""); setLimit(24); setSelected(null); }} className="mt-2 block w-full rounded-lg border border-card-border bg-white px-3 py-2.5 text-sm"><option value="">{c.allCategories}</option>{mediaCategories.map(value => <option key={value} value={value}>{c[value]}</option>)}</select></label><div role="group" aria-label={c.layout} className="flex rounded-lg border border-card-border bg-white p-1"><button type="button" onClick={() => setLayout("grid")} aria-pressed={layout === "grid"} className={`rounded px-3 py-2 text-xs font-bold ${layout === "grid" ? "bg-sage-brand text-white" : "text-slate-brand"}`}>{c.grid}</button><button type="button" onClick={() => setLayout("masonry")} aria-pressed={layout === "masonry"} className={`rounded px-3 py-2 text-xs font-bold ${layout === "masonry" ? "bg-sage-brand text-white" : "text-slate-brand"}`}>{c.masonry}</button></div></div>
    {filtered.length ? <><div className={layout === "grid" ? "mt-7 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" : "mt-7 columns-2 gap-3 md:columns-3 lg:columns-4"}>{filtered.slice(0, limit).map((item, i) => <button key={item.id} type="button" onClick={() => setSelected(item.id)} aria-label={`${c.open}: ${item.alt[lang] || item.projectName}`} className={`group relative block w-full overflow-hidden bg-[#d7e2d9] text-start ${layout === "masonry" ? "mb-3 break-inside-avoid" : ""}`}><div className={`relative ${layout === "masonry" && i % 4 === 0 ? "aspect-[3/4]" : "aspect-[4/3]"}`}><GalleryThumbnail item={item} alt={item.alt[lang] || item.projectName} />{item.kind === "video" && <span className="absolute inset-0 flex items-center justify-center"><span className="rounded-full bg-black/60 p-3 text-white"><Play fill="currentColor" /></span></span>}<span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pb-3 pt-10 text-xs text-white"><strong className="block truncate">{item.projectName}</strong><span className="block">{c[item.category]}{item.kind === "video" ? ` · ${c.video}` : ""}</span>{item.credit && <span className="block">{c.credit}: {item.credit}</span>}{item.kind === "video" && item.posterCredit && <span className="block">{c.posterCredit}: {item.posterCredit}</span>}</span></div></button>)}</div>{filtered.length > limit && <button type="button" onClick={() => setLimit(value => value + 24)} className="mt-6 rounded-full border border-sage-brand px-6 py-3 text-sm font-bold text-sage-brand">{c.more}</button>}</> : <p className="mt-7 text-sm text-ink-secondary">{c.empty}</p>}
    {current && <Lightbox item={current} index={index} total={filtered.length} close={close} move={move} />}
  </div>;
}
