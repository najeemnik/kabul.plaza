import type { Metadata } from "next";
import { SiteContentProvider } from "@/lib/site-content";
import { AboutPage } from "@/components/about-page";
export const metadata: Metadata = { title: "About Kabul Plaza", alternates: { canonical: "/about" } };
export default function Page() { return <SiteContentProvider><AboutPage /></SiteContentProvider>; }
