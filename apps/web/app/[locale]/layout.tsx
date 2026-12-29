import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope, Noto_Kufi_Arabic } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { siteConfig } from "@/config/site";
import { isLocale, localeDirection, locales } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { api } from "@/services";

const sans = Manrope({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["500", "600", "700"],
});
const arabic = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  variable: "--font-arabic",
  display: "swap",
});

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0b0b0a",
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const venue = await api.venue().catch(() => null);
  const place = venue ? `${venue.neighborhood}, ${venue.city}` : null;
  const descriptions = {
    fr: `Escape games cinématiques${place ? ` à ${place}` : ""} avec disponibilités et réservation en ligne.`,
    en: `Cinematic escape rooms${place ? ` in ${place}` : ""} with live availability and online booking.`,
    ar: `غرف هروب سينمائية${place ? ` في ${place}` : ""} مع مواعيد مباشرة وحجز عبر الإنترنت.`,
  };
  const titles = {
    fr: `VenuePilot — Escape game${venue ? ` à ${venue.city}` : ""}`,
    en: `VenuePilot — Escape rooms${venue ? ` in ${venue.city}` : ""}`,
    ar: `VenuePilot — غرف هروب${venue ? ` في ${venue.city}` : ""}`,
  };
  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: titles[locale], template: "%s · VenuePilot" },
    description: descriptions[locale],
    alternates: {
      canonical: `/${locale}`,
      languages: { fr: "/fr", en: "/en", ar: "/ar", "x-default": "/fr" },
    },
    openGraph: {
      type: "website",
      siteName: "VenuePilot",
      locale,
      title: titles[locale],
      description: descriptions[locale],
      url: `/${locale}`,
      images: [
        {
          url: "/opengraph.png",
          width: 1200,
          height: 630,
          alt: "VenuePilot — cinematic escape rooms",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: titles[locale],
      description: descriptions[locale],
      images: ["/opengraph.png"],
    },
    robots: siteConfig.allowIndexing
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = dictionary(locale);
  return (
    <html
      lang={locale}
      dir={localeDirection(locale)}
      className={`${sans.variable} ${display.variable} ${arabic.variable}`}
      data-scroll-behavior="smooth"
    >
      <body>
        <a className="skip-link" href="#main">
          {copy.common.skip}
        </a>
        <Header locale={locale} />
        <main id="main">{children}</main>
        <Footer locale={locale} />
      </body>
    </html>
  );
}
