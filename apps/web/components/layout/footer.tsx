import type { Locale } from "@venuepilot/contracts";
import Link from "next/link";
import { BrandLogo } from "@/components/shared/brand-logo";
import { siteConfig } from "@/config/site";
import { dictionary } from "@/i18n/dictionaries";
import { api } from "@/services";

export async function Footer({ locale }: { locale: Locale }) {
  const copy = dictionary(locale);
  const venue = await api.venue().catch(() => null);
  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div>
          <BrandLogo href={`/${locale}`} className="brand-logo-large" />
          <p>{copy.hero.copy}</p>
        </div>
        <div>
          <p className="footer-label">{copy.nav.experiences}</p>
          <Link href={`/${locale}/experiences`}>{copy.rooms.all}</Link>
          <Link href={`/${locale}/reservation`}>{copy.nav.book}</Link>
          <Link href={`/${locale}/team-building`}>{copy.nav.team}</Link>
        </div>
        <div>
          <p className="footer-label">{copy.nav.visit}</p>
          {venue ? (
            <>
              <p>
                {venue.neighborhood}, {venue.city}
              </p>
              <a href={`tel:${venue.phone.replace(/\s/g, "")}`}>
                <bdi dir="ltr">{venue.phone}</bdi>
              </a>
            </>
          ) : (
            <p className="muted">{copy.visit.unavailable}</p>
          )}
          <p className="muted">{copy.common.byReservation}</p>
        </div>
      </div>
      <div className="shell footer-base">
        <span>
          © {new Date().getFullYear()} {venue?.name ?? siteConfig.name}
        </span>
        <span>{venue ? `Escape game · ${venue.city}` : "Escape game"}</span>
      </div>
    </footer>
  );
}
