import {
  type AvailabilityResponse,
  bookingSearchHorizonDays,
  type Locale,
  type RoomSummary,
  type Venue,
} from "@venuepilot/contracts";
import { notFound } from "next/navigation";
import { BookingFlow } from "@/features/booking/booking-flow";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { localizedPageMetadata } from "@/i18n/metadata";
import { catalogueFacts } from "@/lib/catalogue";
import { dateWithinRange, venueDate } from "@/lib/venue-date";
import { api } from "@/services";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = dictionary(locale);
  return localizedPageMetadata(locale, "/reservation", copy.nav.book, copy.booking.copy);
}

export default async function ReservationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ date?: string; party?: string; slot?: string; room?: string }>;
}) {
  const [{ locale: raw }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const copy = dictionary(locale);
  const firstDate = venueDate();
  const lastDate = venueDate(bookingSearchHorizonDays);
  const initialDate = dateWithinRange(query.date, firstDate, lastDate)
    ? (query.date ?? firstDate)
    : firstDate;
  let rooms: RoomSummary[] = [];
  let venue: Venue | null = null;
  let catalogueFailed = false;
  const [roomsResult, venueResult] = await Promise.allSettled([api.rooms(locale), api.venue()]);
  if (roomsResult.status === "fulfilled") {
    rooms = roomsResult.value;
  } else {
    catalogueFailed = true;
  }
  if (venueResult.status === "fulfilled") venue = venueResult.value;
  const initialRoom = rooms.some((room) => room.id === query.room) ? query.room : undefined;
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
  let initialAvailability: AvailabilityResponse | null = null;
  const [availabilityResult] = await Promise.allSettled([
    facts ? api.availability(initialDate, initialParty, locale) : Promise.resolve(null),
  ]);
  if (availabilityResult.status === "fulfilled") initialAvailability = availabilityResult.value;
  return (
    <>
      <header className="booking-page-head shell">
        <div>
          <p className="overline">{copy.nav.book}</p>
          <h1 className="page-title">{copy.booking.title}</h1>
        </div>
        <p className="lead">{copy.booking.copy}</p>
      </header>
      <section className="booking-page-body shell">
        {facts ? (
          <BookingFlow
            locale={locale}
            firstDate={firstDate}
            lastDate={lastDate}
            initialDate={initialDate}
            initialParty={initialParty}
            initialSlot={query.slot}
            initialRoom={initialRoom}
            initialAvailability={initialAvailability}
            minPartySize={facts.minPlayers}
            maxPartySize={facts.maxPlayers}
            phone={venue?.phone}
          />
        ) : (
          <p className="notice booking-service-notice">
            {catalogueFailed ? copy.discovery.catalogueUnavailable : copy.discovery.noRooms}
          </p>
        )}
      </section>
    </>
  );
}
