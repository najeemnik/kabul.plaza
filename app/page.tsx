import { connection } from "next/server";
import { headers } from "next/headers";
import { getPublicProjects } from "@/lib/public-projects";
import { UIProvider } from "@/lib/ui-context";
import { SiteContentProvider } from "@/lib/site-content";
import { BrandIntro, INTRO_SESSION_KEY } from "@/components/brand-intro";
import { About } from "@/components/about";
import { Communities } from "@/components/communities";
import { FloorSelector } from "@/components/floor-selector";
import { FloatingWhatsApp, Footer } from "@/components/footer";
import { Gallery } from "@/components/gallery";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { LandEngine } from "@/components/land-engine";
import { Resources } from "@/components/resources";

export const instant = false;

export default async function Home() {
  await connection();
  const [publicProjects, nonce] = await Promise.all([
    getPublicProjects(),
    headers().then((value) => value.get("x-nonce") ?? undefined),
  ]);
  const introBoot = `try{if(sessionStorage.getItem(${JSON.stringify(
    INTRO_SESSION_KEY,
  )})==="seen")document.documentElement.classList.add("kp-intro-seen")}catch(e){}`;

  return (
    <>
      <script nonce={nonce} dangerouslySetInnerHTML={{ __html: introBoot }} />
      <BrandIntro />
      <UIProvider initialProjects={publicProjects}>
        <SiteContentProvider>
          <Header />
          <main id="main" tabIndex={-1} className="flex-1">
            <Hero />
            <Communities />
            <FloorSelector />
            <LandEngine />
            <Gallery />
            <About />
            <Resources />
          </main>
          <Footer />
          <FloatingWhatsApp />
        </SiteContentProvider>
      </UIProvider>
    </>
  );
}