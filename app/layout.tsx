import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { BrandIntro } from "@/components/brand-intro";
import { headers } from "next/headers";
import { connection } from "next/server";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";
import { getPublicSettings } from "@/lib/public-settings";

export const metadata: Metadata = {
  metadataBase: new URL("https://kabulplaza.com"),
  title: {
    default: "Kabul Plaza — A Place for Better Living",
    template: "%s · Kabul Plaza",
  },
  description:
    "Explore Kabul Plaza construction, real estate projects and services in Kabul.",
  keywords: [
    "Kabul Plaza",
    "Kabul real estate",
    "Afghanistan apartments",
    "Shareek-Abad",
    "Kabul construction",
    "کابل پلازا",
  ],
  applicationName: "Kabul Plaza",
  authors: [{ name: "Kabul Plaza Construction & Development" }],
  openGraph: {
    type: "website",
    locale: "fa_AF",
    alternateLocale: ["en_US", "ps_AF"],
    url: "https://kabulplaza.com",
    siteName: "Kabul Plaza",
    title: "Kabul Plaza — A Place for Better Living",
    description:
      "Explore Kabul Plaza projects and construction services in Kabul.",
    images: [
      {
        url: "/brand/kabul-plaza-social.png",
        alt: "Kabul Plaza",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kabul Plaza — A Place for Better Living",
    description:
      "Explore Kabul Plaza projects and construction services in Kabul.",
    images: ["/brand/kabul-plaza-social.png"],
  },
  robots: { index: true, follow: true },
  alternates: { canonical: "https://kabulplaza.com" },
};

export const viewport: Viewport = {
  themeColor: "#FAF9F6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// A fresh CSP nonce is required for every HTML response.
export const instant = false;

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "RealEstateAgent",
  name: "Kabul Plaza Construction & Development",
  alternateName: "کابل پلازا",
  url: "https://kabulplaza.com",
  logo: "https://kabulplaza.com/brand/kabul-plaza-v2-logo.png",
  image: "https://kabulplaza.com/brand/kabul-plaza-v2-logo-web.png",
  slogan: "A PLACE FOR BETTER LIVING",
  areaServed: "Kabul, Afghanistan",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  const [requestHeaders, publicSettings] = await Promise.all([
    headers(),
    getPublicSettings(),
  ]);
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const requestedLocale = requestHeaders.get("x-project-locale");
  const projectLocale = requestedLocale === "fa" || requestedLocale === "en" || requestedLocale === "ps" ? requestedLocale : null;
  const jsonLdText = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  const initialLang = projectLocale && publicSettings.localization.enabledLocales.includes(projectLocale) ? projectLocale : publicSettings.localization.defaultLocale;
  const initialDir = initialLang === "en" ? "ltr" : "rtl";

  return (
    <html lang={initialLang} dir={initialDir} className="h-full" suppressHydrationWarning>
      <body className="min-h-full flex flex-col antialiased">
        <script nonce={nonce} type="application/ld+json">
          {jsonLdText}
        </script>
        <LanguageProvider
          initialLang={initialLang}
          enabledLocales={publicSettings.localization.enabledLocales}
          preferInitial={!!projectLocale}
        >
          <Suspense fallback={null}><BrandIntro /></Suspense>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}

export { jsonLd };