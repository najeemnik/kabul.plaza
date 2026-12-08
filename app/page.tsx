import { connection } from "next/server";
import { getPublicProjects } from "@/lib/public-projects";
import { UIProvider } from "@/lib/ui-context";
import { SiteContentProvider } from "@/lib/site-content";
import { About } from "@/components/about";
import { FeaturedProjects } from "@/components/featured-projects";
import { Communities } from "@/components/communities";
import { FloorSelector } from "@/components/floor-selector";
import { FloatingWhatsApp, Footer } from "@/components/footer";
import { Gallery } from "@/components/gallery";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { ProjectNotice } from "@/components/project-notice";
import { LandEngine } from "@/components/land-engine";
import { Resources } from "@/components/resources";

export const instant = false;

export default async function Home({ searchParams }: { searchParams: Promise<{ project?: string; contact?: string }> }) {
  await connection();
  const params = await searchParams;
  let publicProjects: Awaited<ReturnType<typeof getPublicProjects>>;
  let databaseAvailable = true;
  try { publicProjects = await getPublicProjects({ allowFallback: false }); }
  catch { publicProjects = []; databaseAvailable = false; }

  return (
    <>
      <UIProvider key={`${params.project || ""}:${params.contact || ""}`} initialProjects={publicProjects} initialProjectId={params.project} initialResourceTab={params.contact === "1" ? "contact" : "warranty"}>
        <SiteContentProvider>
          <Header />
          <main id="main" tabIndex={-1} className="flex-1">
            <Hero databaseAvailable={databaseAvailable} />
            <FeaturedProjects databaseAvailable={databaseAvailable} />
            <Communities databaseAvailable={databaseAvailable} />
            <FloorSelector />
            <LandEngine />
            <Gallery />
            <About />
            <Resources initialProjectCode={params.contact === "1" && publicProjects.some(project => project.id === params.project) ? params.project : undefined} />
          </main>
          <Footer />
          <FloatingWhatsApp />
          <ProjectNotice />
        </SiteContentProvider>
      </UIProvider>
    </>
  );
}