import type { Locale } from "@venuepilot/contracts";
import type { Metadata } from "next";

export function localizedPageMetadata(
  locale: Locale,
  path: string,
  title: string,
  description: string,
  indexable = true
): Metadata {
  if (!indexable) {
    return { title, description, robots: { index: false, follow: false } };
  }
  const localizedPath = (language: Locale) => `/${language}${path}`;
  return {
    title,
    description,
    alternates: {
      canonical: localizedPath(locale),
      languages: {
        fr: localizedPath("fr"),
        en: localizedPath("en"),
        ar: localizedPath("ar"),
        "x-default": localizedPath("fr"),
      },
    },
    openGraph: { title, description, locale, url: localizedPath(locale) },
    twitter: { card: "summary_large_image", title, description },
  };
}
