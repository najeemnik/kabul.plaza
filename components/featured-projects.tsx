"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { homeCopy } from "@/lib/home-copy";
import { statusLabel } from "./communities";

export function FeaturedProjects({ databaseAvailable }: { databaseAvailable: boolean }) {
  const { lang, t } = useI18n(); const { projectList } = useUI(); const c = homeCopy[lang];
  return <section id="featured-projects" className="bg-canvas py-20 md:py-28" aria-labelledby="featured-title">
    <div className="kp-container">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end"><div><p className="text-[11px] font-bold tracking-[.18em] text-sage-brand uppercase">01 / {c.featured}</p><h2 id="featured-title" className="mt-4 font-display text-3xl text-slate-brand md:text-5xl">{c.featured}</h2><p className="mt-4 max-w-xl text-sm leading-7 text-ink-secondary">{c.featuredIntro}</p></div><a href="#communities" className="inline-flex w-fit items-center gap-2 border-b border-sage-brand pb-1 text-sm font-bold text-sage-brand">{c.all}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" /></a></div>
      {!databaseAvailable ? <p role="status" className="mt-10 text-ink-secondary">{c.unavailable}</p> : !projectList.length ? <p className="mt-10 text-ink-secondary">{c.empty}</p> : <div className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">{projectList.slice(0, 4).map((project, i) => <article key={project.id} className="group flex min-w-0 flex-col bg-white shadow-[0_14px_45px_-32px_rgba(35,51,66,.38)]">
        <Link href={`/projects/${encodeURIComponent(project.slug || project.id)}?lang=${lang}`} className="relative block aspect-[4/3] overflow-hidden bg-[#e7ece7]" aria-label={`${c.detail} · ${project.name[lang]}`}>
          {project.image !== "/images/project-placeholder.svg" ? <Image src={project.image} alt={project.name[lang]} fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw" unoptimized className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" /> : <div className="absolute inset-0 flex flex-col justify-between bg-[linear-gradient(145deg,#dbe5de,#a8beb2)] p-5 text-[#294a3e]"><span className="nums-latin text-xs tracking-[.16em]">{project.serial}</span><div><span className="font-display text-6xl text-[#294a3e]/25">{String(i + 1).padStart(2, "0")}</span><p className="mt-2 text-xs font-semibold">{c.noImage}</p></div></div>}
          <span className="absolute top-4 start-4 bg-[#f9f8f3] px-3 py-1.5 text-[10px] font-bold text-slate-brand">{statusLabel(project.status, t)}</span>
        </Link>
        <div className="flex flex-1 flex-col p-5"><p className="nums-latin text-[10px] font-bold tracking-[.15em] text-sage-brand">{project.serial}</p><h3 className="mt-3 text-lg font-bold text-slate-brand">{project.name[lang]}</h3><p className="mt-2 flex items-start gap-2 text-xs leading-6 text-ink-secondary"><MapPin className="mt-1 h-3.5 w-3.5 shrink-0" />{project.location[lang]}</p><div className="mt-6 flex items-center justify-between border-t border-divider pt-4 text-xs text-ink-secondary"><span>{c.progress}</span><span className="nums-latin font-bold text-slate-brand">{project.completion}%</span></div><Link href={`/projects/${encodeURIComponent(project.slug || project.id)}?lang=${lang}`} className="mt-5 inline-flex w-fit items-center gap-2 text-xs font-bold text-sage-brand">{c.detail}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" /></Link></div>
      </article>)}</div>}
    </div>
  </section>;
}
