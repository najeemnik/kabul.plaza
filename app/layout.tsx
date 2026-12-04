import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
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
    "Kabul Plaza Construction & Development — bright, serene residences in Kabul with verified Sharia deeds, 0% installments, a 2-year builder warranty, and the Shareek-Abad land partnership program.",
  keywords: [
    "Kabul Plaza",
    "Kabul real estate",
    "Afghanistan apartments",
    "Sharia deed",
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
      "Sunlit residences, verified Sharia deeds, and 0% installment plans in the heart of Kabul.",
    images: [
      {
        url: "/images/hero-tower.jpg",
        width: 1200,
        height: 630,
        alt: "Kabul Plaza stone-and-glass residences in daylight",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kabul Plaza — A Place for Better Living",
    description:
      "Sunlit residences, verified Sharia deeds, and 0% installment plans in Kabul.",
    images: ["/images/hero-tower.jpg"],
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
  logo: "https://kabulplaza.com/brand/kabul-plaza-logo.png",
  image: "https://kabulplaza.com/images/hero-tower.jpg",
  slogan: "A PLACE FOR BETTER LIVING",
  telephone: "+93 78 222 2279",
  email: "info@kabulplaza.com",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Kabul Plaza, No. 4, 2nd Ansari Street",
    addressLocality: "Kabul",
    addressCountry: "AF",
  },
  openingHours: "Sa-Th 08:00-18:30",
  areaServed: "Kabul, Afghanistan",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [nonce, publicSettings] = await Promise.all([
    headers().then((value) => value.get("x-nonce") ?? undefined),
    getPublicSettings(),
  ]);
  const jsonLdText = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  const initialLang = publicSettings.localization.defaultLocale;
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
        >
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}

export { jsonLd };