"use client";

import type { Locale } from "@venuepilot/contracts";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { dictionary } from "@/i18n/dictionaries";

export function PrimaryNav({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const copy = dictionary(locale);
  const links = [
    [copy.nav.experiences, "experiences"],
    [copy.nav.team, "team-building"],
    [copy.nav.pricing, "tarifs"],
    [copy.nav.faq, "faq"],
    [copy.nav.visit, "visiter"],
  ] as const;

  return (
    <nav className="desktop-nav" aria-label={copy.common.primaryNavigation}>
      {links.map(([label, segment]) => {
        const href = `/${locale}/${segment}`;
        const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={segment} href={href} aria-current={isCurrent ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
