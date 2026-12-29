import type { MediaAsset, Prisma, Venue as VenueRecord } from "@prisma/client";
import { type Locale, type RoomDetail, type RoomSummary, type Venue } from "@venuepilot/contracts";

export type RoomWithContent = Prisma.RoomGetPayload<{
  include: { translations: true; media: true };
}>;

function translationFor(room: RoomWithContent, locale: Locale) {
  return (
    room.translations.find((translation) => translation.locale === locale) ??
    room.translations.find((translation) => translation.locale === "fr") ??
    room.translations[0]
  );
}

const categoryTranslations: Record<string, Record<Locale, string>> = {
  Aventure: { fr: "Aventure", en: "Adventure", ar: "مغامرة" },
  Thriller: { fr: "Thriller", en: "Thriller", ar: "تشويق" },
  Horreur: { fr: "Horreur", en: "Horror", ar: "رعب" },
  Évasion: { fr: "Évasion", en: "Escape", ar: "هروب" },
  Infiltration: { fr: "Infiltration", en: "Infiltration", ar: "تسلل" },
};

function categoryFor(category: string, locale: Locale): string {
  return categoryTranslations[category]?.[locale] ?? category;
}

function mediaFor(room: RoomWithContent, locale: Locale, roomName: string) {
  const asset = room.media.find((item) => item.isHero) ?? room.media[0];
  if (!asset) {
    return {
      id: `fallback-${room.id}`,
      kind: "IMAGE" as const,
      url: "/media/brand-keyhole.png",
      alt: "",
      isFallback: true,
    };
  }
  return presentMedia(asset, locale, roomName);
}

function presentMedia(asset: MediaAsset, locale: Locale, fallbackAlt: string) {
  const alt = asset.alt as Record<string, string>;
  const localizedAlt = alt[locale];
  const presentedAlt =
    locale === "en" &&
    (!localizedAlt || localizedAlt === alt.fr || localizedAlt.startsWith("Affiche"))
      ? `Experience poster: ${fallbackAlt}`
      : (localizedAlt ?? (locale === "fr" ? alt.fr : undefined) ?? fallbackAlt);
  return {
    id: asset.id,
    kind: asset.kind === "VIDEO" ? ("VIDEO" as const) : ("IMAGE" as const),
    url: asset.url,
    ...(asset.posterUrl ? { posterUrl: asset.posterUrl } : {}),
    alt: presentedAlt,
    ...(asset.width ? { width: asset.width } : {}),
    ...(asset.height ? { height: asset.height } : {}),
    isFallback: false,
  };
}

export function presentRoomSummary(
  room: RoomWithContent,
  locale: Locale,
  startingPriceAmount: number | null
): RoomSummary {
  const translation = translationFor(room, locale);
  const name = translation?.name ?? room.slug;
  return {
    id: room.id,
    slug: room.slug,
    name,
    category: categoryFor(room.category, locale),
    synopsis: translation?.synopsis ?? "",
    durationMinutes: room.durationMinutes,
    minPlayers: room.minPlayers,
    maxPlayers: room.maxPlayers,
    intensity: room.intensity,
    successRate: room.successRate,
    heroMedia: mediaFor(room, locale, name),
    startingPrice:
      startingPriceAmount === null ? null : { currency: "TND", amount: startingPriceAmount },
  };
}

export function presentRoomDetail(
  room: RoomWithContent,
  locale: Locale,
  startingPriceAmount: number | null
): RoomDetail {
  const translation = translationFor(room, locale);
  const summary = presentRoomSummary(room, locale, startingPriceAmount);
  return {
    ...summary,
    description: translation?.description ?? "",
    expectations: stringList(translation?.expectations),
    suitabilityNotes: stringList(translation?.suitabilityNotes),
    seoDescription: translation?.seoDescription ?? summary.synopsis,
    gallery: room.media.map((asset) => presentMedia(asset, locale, summary.name)),
  };
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function presentVenue(venue: VenueRecord): Venue {
  return {
    id: venue.id,
    name: venue.name,
    city: venue.city,
    neighborhood: venue.neighborhood,
    countryCode: "TN",
    timezone: "Africa/Tunis",
    phone: venue.phone,
    email: venue.email,
    mapUrl: venue.mapUrl,
    latitude: venue.latitude,
    longitude: venue.longitude,
    streetAddress: venue.streetAddress,
    teamBuildingPolicy: {
      minParticipants: venue.teamBuildingMinParticipants,
      maxParticipants: venue.teamBuildingMaxParticipants,
    },
  };
}
