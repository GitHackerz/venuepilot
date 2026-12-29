"use client";

import type { Locale } from "@venuepilot/contracts";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { locales } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";

export function LocaleSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hash = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("hashchange", onChange);
      return () => window.removeEventListener("hashchange", onChange);
    },
    () => window.location.hash,
    () => ""
  );
  const copy = dictionary(locale);
  return (
    <nav className="locale-switcher" aria-label={copy.common.languageSelector}>
      {locales.map((item) => {
        const localizedPath = pathname.replace(/^\/(fr|en|ar)(?=\/|$)/, `/${item}`);
        const query = searchParams.toString();
        const href = `${localizedPath}${query ? `?${query}` : ""}${hash}`;
        return (
          <Link
            key={item}
            href={href}
            aria-current={item === locale ? "page" : undefined}
            aria-label={item === "fr" ? "Français" : item === "en" ? "English" : "العربية"}
            lang={item}
          >
            {item.toUpperCase()}
          </Link>
        );
      })}
    </nav>
  );
}
