import {
  type AvailabilityResponse,
  bookingSearchHorizonDays,
  type Locale,
  type RoomDetail,
  type Venue,
} from "@venuepilot/contracts";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvailabilityFinder } from "@/features/booking/availability-finder";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { formatMoney, formatNumber, formatPercentage } from "@/lib/format";
import { imageForMedia, shareImageForMedia } from "@/lib/media";
import { dateWithinRange, venueDate } from "@/lib/venue-date";
import { ApiError, api } from "@/services";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  try {
    const room = await api.room(slug, locale);
    const shareImage = shareImageForMedia(room.heroMedia);
    return {
      title: room.name,
      description: room.seoDescription,
      openGraph: {
        title: room.name,
        description: room.seoDescription,
        ...(shareImage ? { images: [{ url: shareImage, alt: room.heroMedia.alt }] } : {}),
      },
      twitter: {
        card: "summary_large_image",
        title: room.name,
        description: room.seoDescription,
        ...(shareImage ? { images: [shareImage] } : {}),
      },
      alternates: {
        canonical: `/${locale}/experiences/${slug}`,
        languages: {
          fr: `/fr/experiences/${slug}`,
          en: `/en/experiences/${slug}`,
          ar: `/ar/experiences/${slug}`,
        },
      },
    };
  } catch {
    return {};
  }
}

export default async function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ date?: string; party?: string }>;
}) {
  const [{ locale: raw, slug }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const copy = dictionary(locale);
  const [roomResult, venueResult] = await Promise.allSettled([api.room(slug, locale), api.venue()]);
  if (roomResult.status === "rejected") {
    const error = roomResult.reason;
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const room: RoomDetail = roomResult.value;
  const today = venueDate();
  const lastDate = venueDate(bookingSearchHorizonDays);
  const initialDate = dateWithinRange(query.date, today, lastDate) ? (query.date ?? today) : today;
  const requestedParty = Number(query.party);
  const initialParty =
    Number.isInteger(requestedParty) &&
    requestedParty >= room.minPlayers &&
    requestedParty <= room.maxPlayers
      ? requestedParty
      : room.minPlayers;
  let availability: AvailabilityResponse | null = null;
  const venue: Venue | null = venueResult.status === "fulfilled" ? venueResult.value : null;
  const [availabilityResult] = await Promise.allSettled([
    api.availability(initialDate, initialParty, locale),
  ]);
  if (availabilityResult.status === "fulfilled") availability = availabilityResult.value;
  const heroImage = imageForMedia(room.heroMedia);
  return (
    <>
      <article className="detail-hero">
        <div className="detail-copy">
          <p className="overline">{room.category}</p>
          <h1 className="page-title">{room.name}</h1>
          <p className="lead">{room.synopsis}</p>
          <div className="detail-facts">
            <div>
              <small>{copy.common.duration}</small>
              <strong>{formatNumber(room.durationMinutes, locale)} min</strong>
            </div>
            <div>
              <small>{copy.rooms.players}</small>
              <strong>
                {formatNumber(room.minPlayers, locale)}–{formatNumber(room.maxPlayers, locale)}
              </strong>
            </div>
            {room.startingPrice && (
              <div>
                <small>{copy.rooms.from}</small>
                <strong>{formatMoney(room.startingPrice, locale)}</strong>
              </div>
            )}
            {room.successRate !== null && (
              <div>
                <small>{copy.rooms.successRate}</small>
                <strong>{formatPercentage(room.successRate, locale)}</strong>
              </div>
            )}
            {room.intensity && (
              <div>
                <small>{copy.rooms.intensity}</small>
                <strong>{copy.rooms.intensityLevels[room.intensity]}</strong>
              </div>
            )}
          </div>
          <div className="hero-actions">
            <Link className="button button-primary" href="#room-availability">
              {copy.nav.book}
            </Link>
            <Link className="button" href={`/${locale}/experiences`}>
              {copy.nav.experiences}
            </Link>
          </div>
        </div>
        <div className="detail-media">
          <Image
            src={heroImage.src}
            alt={heroImage.isFallback ? "" : room.heroMedia.alt}
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 960px) 100vw, 55vw"
          />
          {heroImage.isFallback && (
            <span className="detail-media-state">{copy.rooms.visualUnavailable}</span>
          )}
        </div>
      </article>
      <section className="room-availability-section" id="room-availability">
        <div className="shell room-availability-inner">
          <div>
            <p className="overline">{copy.finder.kicker}</p>
            <h2 className="section-title">{copy.finder.onlyRoom}</h2>
          </div>
          <AvailabilityFinder
            locale={locale}
            initialDate={initialDate}
            firstDate={today}
            lastDate={lastDate}
            initialParty={initialParty}
            initialResult={availability}
            initialError={availabilityResult.status === "rejected"}
            roomId={room.id}
            localeSuffix={`/experiences/${room.slug}`}
            compact
            minPartySize={room.minPlayers}
            maxPartySize={room.maxPlayers}
            phone={venue?.phone}
          />
        </div>
      </section>
      <section className="section narrow prose-grid">
        <div>
          <p className="overline">
            {locale === "ar" ? "القصة" : locale === "en" ? "The story" : "L’histoire"}
          </p>
          <h2 className="section-title">{room.name}</h2>
        </div>
        <div>
          <p>{room.description}</p>
          {room.expectations.length > 0 && (
            <ul>
              {room.expectations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {room.suitabilityNotes.length > 0 && (
            <div className="notice">
              {room.suitabilityNotes.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </div>
          )}
        </div>
      </section>
      {room.gallery.filter((asset) => asset.id !== room.heroMedia.id).length > 0 && (
        <section className="section shell room-gallery-section">
          <div className="section-head">
            <div>
              <p className="overline">{room.category}</p>
              <h2 className="section-title">{room.name}</h2>
            </div>
          </div>
          <div className="room-gallery">
            {room.gallery
              .filter((asset) => asset.id !== room.heroMedia.id)
              .map((asset) => {
                const galleryImage = imageForMedia(asset);
                return (
                  <figure key={asset.id}>
                    <Image
                      src={galleryImage.src}
                      alt={galleryImage.isFallback ? "" : asset.alt}
                      fill
                      sizes="(max-width: 680px) 100vw, 50vw"
                    />
                    {galleryImage.isFallback && (
                      <figcaption className="room-media-state">
                        {copy.rooms.visualUnavailable}
                      </figcaption>
                    )}
                  </figure>
                );
              })}
          </div>
        </section>
      )}
      {venue && (
        <section className="room-practical shell">
          <div>
            <p className="overline">{copy.nav.visit}</p>
            <h2>{venue.name}</h2>
          </div>
          <p>
            {venue.neighborhood}, {venue.city}
          </p>
          <a href={`tel:${venue.phone.replaceAll(" ", "")}`}>
            <bdi dir="ltr">{venue.phone}</bdi>
          </a>
        </section>
      )}
    </>
  );
}
