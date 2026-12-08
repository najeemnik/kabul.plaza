"use client";
import Link from "next/link";
import { useState } from "react";
import { comparisonCopy } from "@/lib/compare/copy";
import { useCompareIds, writeIds } from "@/lib/compare/selection";
import { useI18n } from "@/lib/i18n";
export function CompareButton({ id }: { id: number }) {
  const { lang } = useI18n(); const c = comparisonCopy[lang]; const ids = useCompareIds(); const active = ids.includes(id); const [error, setError] = useState(false);
  return <div><button type="button" aria-pressed={active} onClick={() => { if (!active && ids.length >= 4) { setError(true); return; } setError(false); writeIds(active ? ids.filter(value => value !== id) : [...ids, id]); }} className="mt-2 w-full rounded-lg border border-sage-brand px-3 py-2 text-sm font-bold text-sage-brand">{active ? c.added : c.add}</button>{error && <p role="alert" className="mt-2 text-xs text-red-700">{c.limit}</p>}</div>;
}
export function CompareLink({ className = "" }: { className?: string }) { const ids = useCompareIds(); const { lang } = useI18n(); return <Link href={`/compare?lang=${lang}`} className={className}>{comparisonCopy[lang].counter} <span aria-label={`${ids.length} / 4`}>({ids.length}/4)</span></Link>; }
