"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useUI } from "@/lib/ui-context";
import { homeCopy } from "@/lib/home-copy";
import { conceptProjectImage } from "@/lib/concept-project-images";
import { statusLabel } from "./communities";

export function FeaturedProjects({ databaseAvailable }: { databaseAvailable: boolean }) {
  const { lang, t } = useI18n();
  const { projectList } = useUI();
  const c = homeCopy[lang];
  return <section id="featured-projects" className="bg-[#fbfaf6] py-20 md:py-32" aria-labelledby="featured-title">
    <div className="kp-container">
      <div className="flex flex-col justify-between gap-8 border-b border-[#d8ddd4] pb-9 md:flex-row md:items-end">
        <div><p className="text-[11px] font-bold tracking-[.16em] text-sage-brand uppercase">01 / {c.featured}</p><h2 id="featured-title" className="mt-4 font-display text-[clamp(2.7rem,5.2vw,5.2rem)] leading-[1.2] tracking-tight text-[#243d35]">{c.featured}</h2><p className="mt-4 max-w-xl text-sm leading-7 text-ink-secondary md:text-base">{c.featuredIntro}</p></div>
        <a href="#communities" className="inline-flex w-fit shrink-0 items-center gap-8 border-b border-sage-brand pb-3 text-sm font-bold text-sage-brand">{c.all}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" /></a>
      </div>
      {!databaseAvailable ? <p role="status" className="mt-10 text-ink-secondary">{c.unavailable}</p> : !projectList.length ? <p className="mt-10 text-ink-secondary">{c.empty}</p> : <div className="mt-9 grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">{projectList.slice(0, 4).map((project, i) => {
        const concept = project.image === "/images/project-placeholder.svg" ? conceptProjectImage(project.serial) : null;
        const image = concept || (project.image !== "/images/project-placeholder.svg" ? project.image : null);
        return <article key={project.id} className="group flex min-w-0 flex-col">
        <Link href={`/projects/${encodeURIComponent(project.slug || project.id)}?lang=${lang}`} className="relative block aspect-[4/3] overflow-hidden bg-[#e7ece7]" aria-label={`${c.detail} · ${project.name[lang]}${concept ? ` · ${c.projectConcept}` : ""}`}>
          {image ? <Image src={image} alt={concept ? c.projectConcept : project.name[lang]} fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw" unoptimized className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" /> : <div className="absolute inset-0 overflow-hidden bg-[#e1e8df] text-[#34584a]">
            <div aria-hidden className="absolute inset-x-[14%] bottom-0 top-[18%] border-x border-t border-[#9fb5a6] opacity-70"><div className="absolute inset-x-[14%] bottom-0 top-[14%] border-x border-t border-[#9fb5a6]" /><div className="absolute inset-x-[28%] bottom-0 top-[28%] border-x border-t border-[#9fb5a6]" /></div>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#dae4d9] to-transparent p-5 pt-20"><span className="nums-latin font-display text-6xl text-[#34584a]/25">{String(i + 1).padStart(2, "0")}</span><p className="mt-3 text-xs font-semibold">{c.noImage}</p></div>
          </div>}
          {concept ? <span className="absolute bottom-3 start-3 max-w-[75%] bg-[#172b25]/95 px-2.5 py-2 text-[11px] font-bold leading-4 text-white">{c.projectConcept}</span> : null}
          <span className="absolute top-4 start-4 bg-[#faf9f4] px-3 py-2 text-[10px] font-bold text-[#274438]">{statusLabel(project.status, t)}</span>
          <span aria-hidden className="absolute bottom-4 end-4 grid h-10 w-10 place-items-center rounded-full bg-white text-[#274438] transition-transform group-hover:-translate-y-1"><ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" /></span>
        </Link>
        <div className="flex flex-1 flex-col pt-5"><p className="nums-latin text-[10px] font-bold tracking-[.15em] text-sage-brand">{project.serial}</p><h3 className="mt-2 text-xl font-bold text-[#243d35]">{project.name[lang]}</h3><p className="mt-2 flex items-start gap-2 text-xs leading-6 text-ink-secondary"><MapPin className="mt-1 h-3.5 w-3.5 shrink-0" />{project.location[lang]}</p><div className="mt-5 flex items-center justify-between border-t border-[#d8ddd4] pt-4 text-xs text-ink-secondary"><span>{c.progress}</span><span className="nums-latin font-bold text-[#243d35]">{project.completion}%</span></div><Link href={`/projects/${encodeURIComponent(project.slug || project.id)}?lang=${lang}`} className="mt-5 inline-flex w-fit items-center gap-2 text-xs font-bold text-sage-brand">{c.detail}<ArrowUpRight className="h-4 w-4 rtl:scale-x-[-1]" /></Link></div>
      </article>; })}</div>}
    </div>
  </section>;
}
