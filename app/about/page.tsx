import { ScrollExperience } from "@/components/scroll-experience";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getPublicProjects } from "@/lib/public-projects";
import { UIProvider } from "@/lib/ui-context";
import { SiteContentProvider } from "@/lib/site-content";
import { CompanyAbout } from "@/components/company-about";
import { FloatingWhatsApp, Footer } from "@/components/footer";
import { Header } from "@/components/header";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Discover Kabul Plaza Construction & Development: more than 15 years of Afghan real estate and construction experience, guided by quality, transparency, and lasting value.",
  alternates: { canonical: "https://kabulplaza.com/about" },
  openGraph: {
    title: "About Kabul Plaza",
    description:
      "Our company story, goals, values, services, experience, and vision for a modern, livable Kabul.",
    url: "https://kabulplaza.com/about",
    images: ["/images/gallery-exterior-1.jpg"],
  },
};

export const instant = false;

export default async function AboutPage() {
  await connection();
  const publicProjects = await getPublicProjects();

  return (
    <UIProvider initialProjects={publicProjects}>
      <SiteContentProvider>
        <Header />
        <main id="main" tabIndex={-1} className="flex-1">
          <CompanyAbout />
        </main>
        <Footer />
        <FloatingWhatsApp />
        <ScrollExperience />
      </SiteContentProvider>
    </UIProvider>
  );
}