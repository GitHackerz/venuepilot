import type { Locale } from "@venuepilot/contracts";
import Link from "next/link";
import { BrandLogo } from "@/components/shared/brand-logo";
import { dictionary } from "@/i18n/dictionaries";
import { LocaleSwitcher } from "./locale-switcher";
import { MobileNav } from "./mobile-nav";
import { PrimaryNav } from "./primary-nav";

export function Header({ locale }: { locale: Locale }) {
  const copy = dictionary(locale);
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <BrandLogo href={`/${locale}`} priority />
        <PrimaryNav locale={locale} />
        <div className="header-actions">
          <LocaleSwitcher locale={locale} />
          <Link className="button button-primary header-book" href={`/${locale}/reservation`}>
            {copy.nav.book}
          </Link>
          <Link className="mobile-book" href={`/${locale}/reservation`}>
            {copy.nav.book}
          </Link>
          <MobileNav locale={locale} />
        </div>
      </div>
    </header>
  );
}
