"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Building2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { statusLabel } from "@/lib/project-status";

const labels = {
  fa: { title: "پروژه‌های کابل پلازا", view: "دیدن پروژه", close: "بستن اعلان‌های پروژه" },
  en: { title: "Explore Kabul Plaza", view: "View project", close: "Dismiss project suggestions" },
  ps: { title: "د کابل پلازا پروژې", view: "پروژه وګورئ", close: "د پروژې خبرتیاوې بندې کړئ" },
};
const dismissedKey = "kp-project-suggestions-dismissed";

/** Suggestions, not transactions or claims of recent activity. */
export function ProjectNotice() {
  const { projectList } = useUI();
  const { lang, t } = useI18n();
  const [notice, setNotice] = useState<{ id: string; corner: number } | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [focused, setFocused] = useState(false);
  const last = useRef("");
  const node = useRef<HTMLDivElement>(null);
  const c = labels[lang];

  useEffect(() => {
    try { if (sessionStorage.getItem(dismissedKey)) return; } catch { /* storage may be disabled */ }
    if (dismissed || !projectList.length) return;
    let showTimer: number | undefined;
    const dismissForInteraction = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && !node.current?.contains(target) && target.matches("input, textarea, select, [contenteditable=true]")) setNotice(null);
    };
    const next = () => {
      const active = document.activeElement;
      const busy = document.hidden || document.querySelector('[role="dialog"], dialog[open]') || (active instanceof HTMLElement && active.matches("input, textarea, select, [contenteditable=true]"));
      if (!busy && !node.current?.contains(active)) {
        const candidates = projectList.length > 1 ? projectList.filter(project => project.id !== last.current) : projectList;
        const project = candidates[Math.floor(Math.random() * candidates.length)];
        last.current = project.id;
        setNotice({ id: project.id, corner: Math.floor(Math.random() * 4) });
      }
      showTimer = window.setTimeout(next, 45000);
    };
    showTimer = window.setTimeout(next, 12000);
    document.addEventListener("focusin", dismissForInteraction);
    const observer = new MutationObserver(() => { if (document.querySelector('[role="dialog"], dialog[open]')) setNotice(null); });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { window.clearTimeout(showTimer); observer.disconnect(); document.removeEventListener("focusin", dismissForInteraction); };
  }, [projectList, dismissed]);

  useEffect(() => {
    if (!notice || focused) return;
    const timer = window.setTimeout(() => setNotice(null), 12000);
    return () => window.clearTimeout(timer);
  }, [notice, focused]);

  const project = projectList.find(item => item.id === notice?.id);
  if (!notice || !project || dismissed) return null;
  const side = notice.corner % 2 === 0 ? "left-3 sm:left-6" : "right-3 sm:right-6";
  const vertical = notice.corner < 2 ? "top-28 sm:top-32" : "bottom-24";
  return <aside ref={node} aria-label={c.title} className={`fixed ${side} ${vertical} z-40 w-[min(19rem,calc(100vw-1.5rem))] rounded-2xl border border-[#d5dfd7] bg-white p-4 text-start shadow-[0_18px_55px_-15px_rgba(24,52,41,.35)]`} onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage-tint text-sage-brand"><Building2 className="h-5 w-5" aria-hidden /></span><div className="min-w-0 flex-1"><p className="text-[10px] font-bold text-ink-muted">{c.title}</p><p className="mt-1 text-sm font-bold text-slate-brand">{project.name[lang]}</p><p className="mt-1 text-xs text-ink-secondary">{statusLabel(project.status, t)}</p><Link href={`/projects/${encodeURIComponent(project.slug || project.id)}?lang=${lang}`} className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-sage-brand">{c.view}<ArrowUpRight className="h-3.5 w-3.5 rtl:scale-x-[-1]" /></Link></div><button type="button" aria-label={c.close} onClick={() => { try { sessionStorage.setItem(dismissedKey, "1"); } catch { /* dismissal still applies in this page */ } setDismissed(true); setNotice(null); }} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-secondary hover:bg-panel"><X className="h-4 w-4" /></button></div>
  </aside>;
}
