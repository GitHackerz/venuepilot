import type { AvailabilitySlot, Locale, RoomSummary } from "@venuepilot/contracts";
import { ArrowUpRight, Clock3, Gauge, Target, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { dictionary } from "@/i18n/dictionaries";
import {
  formatCompactSessionDate,
  formatMoney,
  formatNumber,
  formatPercentage,
} from "@/lib/format";
import { imageForMedia } from "@/lib/media";

export type RoomAvailabilityHint = {
  partySize: number;
  timezone: string;
  slot: AvailabilitySlot | null;
  loading?: boolean;
};

export function RoomCard({
  room,
  locale,
  priority = false,
  availability,
  headingLevel = "h3",
}: {
  room: RoomSummary;
  locale: Locale;
  priority?: boolean;
  availability?: RoomAvailabilityHint;
  headingLevel?: "h2" | "h3";
}) {
  const copy = dictionary(locale);
  const Heading = headingLevel;
  const image = imageForMedia(room.heroMedia);
  return (
    <article className="room-card">
      <Link
        href={`/${locale}/experiences/${room.slug}`}
        className="room-image"
        aria-label={`${copy.rooms.discover} ${room.name}`}
      >
        <Image
          src={image.src}
          alt={image.isFallback ? "" : room.heroMedia.alt}
          fill
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 33vw"
        />
        <span className="room-index" aria-hidden="true">
          {room.category}
        </span>
        {image.isFallback && (
          <span className="room-media-state">{copy.rooms.visualUnavailable}</span>
        )}
      </Link>
      <div className="room-card-body">
        <div>
          <p className="overline">{room.category}</p>
          <Heading>{room.name}</Heading>
          <p>{room.synopsis}</p>
        </div>
        <div className="room-meta">
          <span>
            <Users size={15} aria-hidden="true" /> {formatNumber(room.minPlayers, locale)}–
            {formatNumber(room.maxPlayers, locale)} {copy.rooms.players}
          </span>
          <span>
            <Clock3 size={15} aria-hidden="true" /> {formatNumber(room.durationMinutes, locale)}{" "}
            {copy.common.duration}
          </span>
          {room.intensity && (
            <span>
              <Gauge size={15} aria-hidden="true" /> {copy.rooms.intensityLevels[room.intensity]}
            </span>
          )}
        </div>
        {availability && (
          <div className="room-next-slot">
            <span>
              {copy.rooms.nextAvailability} ·{" "}
              {copy.rooms.availabilityFor.replace(
                "{party}",
                formatNumber(availability.partySize, locale)
              )}
            </span>
            <strong>
              {availability.loading
                ? copy.finder.loading
                : availability.slot
                  ? formatCompactSessionDate(
                      availability.slot.startsAt,
                      locale,
                      availability.timezone
                    ) + (availability.slot.status === "PHONE_ONLY" ? ` · ${copy.common.call}` : "")
                  : copy.rooms.noAvailabilityToday}
            </strong>
          </div>
        )}
        <div className="room-card-foot">
          {(room.startingPrice || room.successRate !== null) && (
            <div>
              {room.startingPrice && (
                <span>
                  {copy.rooms.from} {formatMoney(room.startingPrice, locale)}
                </span>
              )}
              {room.successRate !== null && (
                <small>
                  <Target size={13} aria-hidden="true" /> {copy.rooms.successRate}{" "}
                  {formatPercentage(room.successRate, locale)}
                </small>
              )}
            </div>
          )}
          <Link href={`/${locale}/experiences/${room.slug}`}>
            {copy.rooms.discover}{" "}
            <ArrowUpRight className="directional-icon" size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
