import type { Locale } from "@venuepilot/contracts";

export const locales = ["fr", "en", "ar"] as const satisfies readonly Locale[];
export const defaultLocale: Locale = "fr";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}
