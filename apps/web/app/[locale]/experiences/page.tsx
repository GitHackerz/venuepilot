import type { AvailabilityResponse, Locale, RoomSummary, Venue } from "@venuepilot/contracts";
import { notFound } from "next/navigation";
import { ExperienceCatalogue } from "@/features/experiences/experience-catalogue";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { localizedPageMetadata } from "@/i18n/metadata";
import { catalogueFacts } from "@/lib/catalogue";
import { venueDate } from "@/lib/venue-date";
import { api } from "@/services";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = dictionary(locale);
  return localizedPageMetadata(
    locale,
    "/experiences",
    copy.nav.experiences,
    copy.pages.experiencesCopy
  );
}

export default async function ExperiencesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string; party?: string }>;
}) {
  const [{ locale: raw }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const copy = dictionary(locale);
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
  const initialCategory = rooms.some((room) => room.category === query.category)
    ? (query.category ?? "all")
    : "all";
  const requestedParty = Number(query.party);
  const facts = catalogueFacts(rooms);
  const initialParty =
    facts &&
    Number.isInteger(requestedParty) &&
    requestedParty >= facts.minPlayers &&
    requestedParty <= facts.maxPlayers
      ? requestedParty
      : 0;
  const availabilityDate = venueDate();
  const availabilityParty = initialParty || facts?.commonPartySize;
  let initialAvailability: AvailabilityResponse | null = null;
  let initialAvailabilityFailed = false;
  if (availabilityParty) {
    try {
      initialAvailability = await api.availability(availabilityDate, availabilityParty, locale);
    } catch {
      initialAvailabilityFailed = true;
    }
  }
  return (
    <>
      <header className="page-hero catalogue-hero shell">
        <p className="overline">{copy.rooms.kicker}</p>
        <h1 className="page-title">{copy.pages.experiencesTitle}</h1>
        <p className="lead">{copy.pages.experiencesCopy}</p>
      </header>
      <section className="section shell catalogue-section">
        {rooms.length ? (
          <ExperienceCatalogue
            rooms={rooms}
            locale={locale}
            initialCategory={initialCategory}
            initialParty={initialParty}
            availabilityDate={availabilityDate}
            initialAvailabilityParty={availabilityParty ?? 0}
            initialAvailability={initialAvailability}
            initialAvailabilityFailed={initialAvailabilityFailed}
            phone={venue?.phone}
          />
        ) : (
          <p className="notice">
            {catalogueFailed ? copy.discovery.catalogueUnavailable : copy.discovery.noRooms}
          </p>
        )}
      </section>
    </>
  );
}
