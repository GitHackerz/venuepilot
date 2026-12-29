import type { Locale, Venue } from "@venuepilot/contracts";
import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { localizedPageMetadata } from "@/i18n/metadata";
import { api } from "@/services";

export const dynamic = "force-dynamic";

function openStreetMapEmbed(latitude: number, longitude: number): string {
  const offset = 0.006;
  const params = new URLSearchParams({
    bbox: `${longitude - offset},${latitude - offset},${longitude + offset},${latitude + offset}`,
    layer: "mapnik",
    marker: `${latitude},${longitude}`,
  });
  return `https://www.openstreetmap.org/export/embed.html?${params.toString()}`;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = dictionary(locale);
  return localizedPageMetadata(locale, "/visiter", copy.nav.visit, copy.pages.visitTitle);
}

export default async function VisitPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const copy = dictionary(locale);
  let venue: Venue | null = null;
  try {
    venue = await api.venue();
  } catch {
    venue = null;
  }
  return (
    <>
      <header className="page-hero shell">
        <p className="overline">{copy.nav.visit}</p>
        <h1 className="page-title">{copy.pages.visitTitle}</h1>
        <p className="lead">{copy.visit.intro}</p>
      </header>
      <section className="section shell prose-grid">
        <div>
          <p className="overline">{copy.common.location}</p>
          <h2 className="section-title">{venue?.name ?? copy.states.errorCopy}</h2>
        </div>
        {venue ? (
          <div>
            <div className="map-frame">
              {venue.latitude != null && venue.longitude != null && (
                <iframe
                  title={`${copy.common.location} · ${venue.name}`}
                  src={openStreetMapEmbed(venue.latitude, venue.longitude)}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="map-card">
                <p className="overline">{venue.neighborhood}</p>
                <h3>{venue.city}</h3>
                <p>{copy.visit.mapCopy}</p>
                <a className="button" href={venue.mapUrl} target="_blank" rel="noreferrer">
                  {copy.visit.mapTitle}{" "}
                  <ExternalLink className="directional-icon" size={15} aria-hidden="true" />
                </a>
              </div>
            </div>
            <dl className="venue-facts">
              <div>
                <dt>{copy.common.call}</dt>
                <dd>
                  <a href={`tel:${venue.phone.replace(/\s/g, "")}`}>
                    <bdi dir="ltr">{venue.phone}</bdi>
                  </a>
                </dd>
              </div>
              {venue.streetAddress && (
                <div>
                  <dt>{copy.visit.fullAddress}</dt>
                  <dd>{venue.streetAddress}</dd>
                </div>
              )}
              {venue.email && (
                <div>
                  <dt>{copy.visit.email}</dt>
                  <dd>
                    <a href={`mailto:${venue.email}`}>
                      <bdi dir="ltr">{venue.email}</bdi>
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        ) : (
          <p className="notice">{copy.states.errorCopy}</p>
        )}
      </section>
    </>
  );
}
