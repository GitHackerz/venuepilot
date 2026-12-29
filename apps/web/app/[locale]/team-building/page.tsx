import type { Locale, Venue } from "@venuepilot/contracts";
import Image from "next/image";
import { notFound } from "next/navigation";
import { TeamBuildingForm } from "@/features/team-building/team-building-form";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { localizedPageMetadata } from "@/i18n/metadata";
import { formatNumber } from "@/lib/format";
import { venueDate } from "@/lib/venue-date";
import { api } from "@/services";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = dictionary(locale);
  return localizedPageMetadata(locale, "/team-building", copy.nav.team, copy.home.teamCopy);
}

export default async function TeamBuildingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const copy = dictionary(locale);
  let venue: Venue | null = null;
  try {
    venue = await api.venue();
  } catch {
    /* The form is withheld when its server-owned policy is unavailable. */
  }
  const policy = venue?.teamBuildingPolicy;
  return (
    <>
      <section className="detail-hero">
        <div className="detail-copy">
          <p className="overline">{copy.nav.team}</p>
          <h1 className="page-title">{copy.pages.teamTitle}</h1>
          <p className="lead">{copy.home.teamCopy}</p>
          <div className="detail-facts team-facts">
            {policy && (
              <div>
                <small>{copy.rooms.players}</small>
                <strong>
                  {formatNumber(policy.minParticipants, locale)}–
                  {formatNumber(policy.maxParticipants, locale)}
                </strong>
              </div>
            )}
            {venue && (
              <div>
                <small>{copy.common.location}</small>
                <strong>{venue.city}</strong>
              </div>
            )}
          </div>
        </div>
        <div className="detail-media">
          <Image
            src="/media/brand-keyhole.png"
            alt=""
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 960px) 100vw, 55vw"
          />
        </div>
      </section>
      <section className="form-shell shell">
        <div>
          <p className="overline">{copy.team.kicker}</p>
          <h2 className="section-title">{copy.team.title}</h2>
          <p className="lead">{copy.team.copy}</p>
        </div>
        {policy ? (
          <TeamBuildingForm
            locale={locale}
            minParticipants={policy.minParticipants}
            maxParticipants={policy.maxParticipants}
            firstDate={venueDate()}
          />
        ) : (
          <p className="notice">{copy.team.unavailable}</p>
        )}
      </section>
    </>
  );
}
