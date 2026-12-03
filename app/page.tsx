import { connection } from "next/server";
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

  return (
    <>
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
    </>
  );
}