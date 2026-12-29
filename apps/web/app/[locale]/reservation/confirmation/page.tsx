import type { BookingConfirmation, Locale } from "@venuepilot/contracts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bookingStatusCopy } from "@/i18n/booking-status";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { localizedPageMetadata } from "@/i18n/metadata";
import { formatMoney, formatNumber } from "@/lib/format";
import { ApiError, api } from "@/services";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = dictionary(locale);
  return localizedPageMetadata(
    locale,
    "/reservation/confirmation",
    copy.booking.confirmationMetaTitle,
    copy.booking.confirmationMetaDescription,
    false
  );
}

function calendarStamp(value: string): string {
  return new Date(value)
    .toISOString()
    .replaceAll("-", "")
    .replaceAll(":", "")
    .replace(/\.\d{3}Z$/, "Z");
}
export default async function ConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ reference?: string; token?: string }>;
}) {
  const [{ locale: raw }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const copy = dictionary(locale);
  const venuePromise = api.venue().catch(() => null);
  let booking: BookingConfirmation | null = null;
  let failure: "invalid" | "service" | null = query.reference && query.token ? null : "invalid";
  if (query.reference && query.token) {
    try {
      booking = await api.booking(query.reference, query.token);
    } catch (error) {
      failure =
        error instanceof ApiError && [400, 404].includes(error.status) ? "invalid" : "service";
    }
  }
  if (!booking) {
    const venue = await venuePromise;
    return (
      <section className="section narrow confirmation-invalid">
        <p className="overline">{copy.nav.book}</p>
        <h1 className="page-title">{copy.common.errorTitle}</h1>
        <p className="lead">
          {failure === "service"
            ? copy.booking.confirmationUnavailable
            : copy.booking.secureLinkError}
        </p>
        <div className="confirmation-actions">
          <Link className="button button-primary" href={`/${locale}/reservation`}>
            {copy.nav.book}
          </Link>
          {venue?.phone && (
            <a className="button" href={`tel:${venue.phone.replaceAll(" ", "")}`}>
              {copy.common.call}
            </a>
          )}
        </div>
      </section>
    );
  }
  const localDate = new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: booking.venue.timezone,
  }).format(new Date(booking.startsAt));
  const status = bookingStatusCopy(locale, booking.status);
  const isConfirmed = booking.status === "CONFIRMED";
  const canShare = booking.status === "PENDING" || isConfirmed;
  const location =
    booking.venue.streetAddress ?? `${booking.venue.neighborhood}, ${booking.venue.city}`;
  const calendarQuery = new URLSearchParams({
    action: "TEMPLATE",
    text: `${booking.room.name} · ${booking.venue.name}`,
    dates: `${calendarStamp(booking.startsAt)}/${calendarStamp(booking.endsAt)}`,
    details: `${copy.booking.reference}: ${booking.reference}`,
    location,
  });
  const shareQuery = new URLSearchParams({
    subject: `${booking.room.name} · ${booking.reference}`,
    body: `${localDate}\n${location}\n${booking.reference}`,
  });
  return (
    <section className="section shell confirmation-page">
      <div className="confirmation-intro">
        <p className="overline">{status.label}</p>
        <h1 className="page-title">{status.title}</h1>
        <p className="lead">{status.description}</p>
      </div>
      <div className="confirmation-ticket">
        <div className="confirmation-reference">
          <span>{copy.booking.reference}</span>
          <strong>{booking.reference}</strong>
        </div>
        <div className="confirmation-main">
          <div>
            <p className="overline">{booking.room.category}</p>
            <h2>{booking.room.name}</h2>
            <p>{localDate}</p>
            <p>
              {formatNumber(booking.partySize, locale)} {copy.rooms.players} · {location}
            </p>
          </div>
          <div className="confirmation-total">
            <span>{copy.booking.total}</span>
            <strong>{formatMoney(booking.totalPrice, locale)}</strong>
          </div>
        </div>
        <div className="confirmation-next">
          <strong>{status.label}</strong>
          <p>{status.description}</p>
        </div>
      </div>
      <div className="confirmation-actions">
        {isConfirmed && (
          <>
            <a
              className="button button-primary"
              href={`https://calendar.google.com/calendar/render?${calendarQuery.toString()}`}
              target="_blank"
              rel="noreferrer"
            >
              {copy.booking.calendar}
            </a>
            <a className="button" href={booking.venue.mapUrl} target="_blank" rel="noreferrer">
              {copy.booking.directions}
            </a>
          </>
        )}
        {canShare && (
          <a className="button" href={`mailto:?${shareQuery.toString()}`}>
            {copy.booking.share}
          </a>
        )}
        <a className="button" href={`tel:${booking.venue.phone.replaceAll(" ", "")}`}>
          {copy.booking.manage}
        </a>
        <Link className="button" href={`/${locale}`}>
          {copy.booking.backHome}
        </Link>
      </div>
    </section>
  );
}
