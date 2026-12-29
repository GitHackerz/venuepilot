import {
  type AvailabilityResponse,
  bookingSearchHorizonDays,
  type Locale,
  type RoomSummary,
  type Venue,
} from "@venuepilot/contracts";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RoomCard } from "@/components/shared/room-card";
import { siteConfig } from "@/config/site";
import { AvailabilityFinder } from "@/features/booking/availability-finder";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { catalogueFacts } from "@/lib/catalogue";
import { formatNumber } from "@/lib/format";
import { dateWithinRange, venueDate } from "@/lib/venue-date";
import { api } from "@/services";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title:
      locale === "ar"
        ? "غرف الهروب السينمائية في تونس"
        : locale === "en"
          ? "Cinematic escape rooms"
          : "Escape games cinématiques",
  };
}

export default async function Home({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ date?: string; party?: string }>;
}) {
  const [{ locale: rawLocale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const copy = dictionary(locale);
  const today = venueDate();
  const lastDate = venueDate(bookingSearchHorizonDays);
  const initialDate = dateWithinRange(query.date, today, lastDate) ? (query.date ?? today) : today;
  const hasAvailabilityQuery = Boolean(query.date || query.party);
  let rooms: RoomSummary[] = [];
  let availability: AvailabilityResponse | null = null;
  let venue: Venue | null = null;
  const [roomsResult, venueResult] = await Promise.allSettled([api.rooms(locale), api.venue()]);
  if (roomsResult.status === "fulfilled") rooms = roomsResult.value;
  if (venueResult.status === "fulfilled") venue = venueResult.value;
  const facts = catalogueFacts(rooms);
  const requestedParty = Number(query.party);
  const defaultParty = facts?.commonPartySize ?? 0;
  const initialParty =
    facts &&
    Number.isInteger(requestedParty) &&
    requestedParty >= facts.minPlayers &&
    requestedParty <= facts.maxPlayers
      ? requestedParty
      : defaultParty;
  const availabilityResult = await Promise.allSettled([
    facts && hasAvailabilityQuery
      ? api.availability(initialDate, initialParty, locale)
      : Promise.resolve(null),
  ]);
  if (availabilityResult[0]?.status === "fulfilled") availability = availabilityResult[0].value;
  const trustItems = facts
    ? [
        copy.trust.privateSessions,
        copy.trust.experiences.replace("{count}", formatNumber(facts.roomCount, locale)),
        copy.trust.players
          .replace("{min}", formatNumber(facts.minPlayers, locale))
          .replace("{max}", formatNumber(facts.maxPlayers, locale)),
        copy.trust.duration.replace(
          "{duration}",
          facts.durations.map((duration) => formatNumber(duration, locale)).join(" / ")
        ),
      ]
    : [copy.trust.privateSessions];
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "EntertainmentBusiness",
    name: venue?.name ?? siteConfig.name,
    ...(venue?.phone ? { telephone: venue.phone } : {}),
    ...(venue
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: venue.streetAddress ?? undefined,
            addressLocality: venue.city,
            addressCountry: venue.countryCode,
          },
        }
      : {}),
    ...(venue?.latitude != null && venue.longitude != null
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: venue.latitude,
            longitude: venue.longitude,
          },
        }
      : {}),
    url: `${siteConfig.url}/${locale}`,
  };
  return (
    <>
      <script type="application/ld+json">
        {JSON.stringify(structuredData).replace(/</g, "\\u003c")}
      </script>
      <section className="hero">
        <div className="hero-media">
          <Image
            src="/media/hero-venuepilot.png"
            alt=""
            fill
            loading="eager"
            fetchPriority="high"
            sizes="100vw"
          />
        </div>
        <div className="shell hero-grid">
          <div className="hero-copy">
            <p className="overline">
              {venue
                ? `${copy.hero.kicker} · ${venue.neighborhood}, ${venue.city}`
                : copy.hero.kicker}
            </p>
            <h1 className="display-title">
              {copy.hero.title}
              <span className="hero-title-accent">{copy.hero.accent}</span>
            </h1>
            <p className="lead">{copy.hero.copy}</p>
            <div className="hero-actions">
              <Link className="button button-primary" href={`/${locale}/reservation`}>
                {copy.hero.primary}
              </Link>
              <Link className="button" href={`/${locale}/experiences`}>
                {copy.hero.secondary}
              </Link>
            </div>
          </div>
          {facts && (
            <aside className="hero-aside">
              <strong>
                {facts.durations.map((duration) => formatNumber(duration, locale)).join(" / ")} min
              </strong>
              <p>
                {locale === "ar"
                  ? "عند بداية العد التنازلي، يصبح كل تفصيل مهمًا."
                  : locale === "en"
                    ? "When the countdown begins, every detail matters."
                    : "Quand le compte à rebours démarre, chaque détail compte."}
              </p>
            </aside>
          )}
          <div className="hero-booking">
            <div className="hero-booking-heading">
              <p className="overline">{copy.finder.kicker}</p>
              <strong>{copy.finder.title}</strong>
            </div>
            {facts ? (
              <AvailabilityFinder
                locale={locale}
                initialDate={initialDate}
                firstDate={today}
                lastDate={lastDate}
                initialParty={initialParty}
                initialResult={availability}
                initialError={hasAvailabilityQuery && availabilityResult[0]?.status === "rejected"}
                minPartySize={facts.minPlayers}
                maxPartySize={facts.maxPlayers}
                phone={venue?.phone}
              />
            ) : (
              <p className="finder-message">
                {roomsResult.status === "rejected"
                  ? copy.discovery.catalogueUnavailable
                  : copy.discovery.noRooms}
              </p>
            )}
          </div>
        </div>
      </section>
      <div className="trust-strip">
        <div className="shell trust-grid">
          {trustItems.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      </div>
      <section className="section shell">
        <div className="section-head">
          <div>
            <p className="overline">{copy.rooms.kicker}</p>
            <h2 className="section-title">{copy.rooms.title}</h2>
            <p className="lead">{copy.rooms.copy}</p>
          </div>
          <Link className="button" href={`/${locale}/experiences`}>
            {copy.rooms.all}
          </Link>
        </div>
        {rooms.length ? (
          <div className="room-grid featured-room-grid">
            {rooms.slice(0, 6).map((room) => (
              <RoomCard room={room} locale={locale} key={room.id} />
            ))}
          </div>
        ) : (
          <div className="notice">
            {roomsResult.status === "rejected"
              ? copy.discovery.catalogueUnavailable
              : copy.discovery.noRooms}
          </div>
        )}
      </section>
      <section className="section shell">
        <div className="section-head">
          <div>
            <p className="overline">{copy.home.howKicker}</p>
            <h2 className="section-title">{copy.home.howTitle}</h2>
          </div>
        </div>
        <div className="how-grid">
          {copy.home.steps.map(([number, title, text]) => (
            <article className="how-step" key={number}>
              <small>{number}</small>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="split-banner">
        <div className="split-banner-media">
          <Image
            src="/media/hero-venuepilot.png"
            alt=""
            fill
            sizes="(max-width: 960px) 100vw, 50vw"
          />
        </div>
        <div className="split-banner-copy">
          <div>
            <p className="overline">{copy.nav.team}</p>
            <h2 className="section-title">{copy.home.teamTitle}</h2>
            <p className="lead">{copy.home.teamCopy}</p>
            <Link className="button button-primary" href={`/${locale}/team-building`}>
              {copy.home.teamCta}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
