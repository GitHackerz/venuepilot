"use client";

import type { AvailabilityResponse, Locale, RoomSummary } from "@venuepilot/contracts";
import { useRef, useState } from "react";
import { RoomCard } from "@/components/shared/room-card";
import { dictionary } from "@/i18n/dictionaries";
import { catalogueFacts } from "@/lib/catalogue";
import { formatNumber } from "@/lib/format";
import { api } from "@/services";

export function ExperienceCatalogue({
  rooms,
  locale,
  initialCategory = "all",
  initialParty = 0,
  availabilityDate,
  initialAvailabilityParty,
  initialAvailability,
  initialAvailabilityFailed,
  phone,
}: {
  rooms: RoomSummary[];
  locale: Locale;
  initialCategory?: string;
  initialParty?: number;
  availabilityDate: string;
  initialAvailabilityParty: number;
  initialAvailability: AvailabilityResponse | null;
  initialAvailabilityFailed: boolean;
  phone?: string;
}) {
  const copy = dictionary(locale);
  const [category, setCategory] = useState(initialCategory);
  const [partySize, setPartySize] = useState(initialParty);
  const [availability, setAvailability] = useState(initialAvailability);
  const [availabilityParty, setAvailabilityParty] = useState(initialAvailabilityParty);
  const [availabilityState, setAvailabilityState] = useState<"idle" | "loading" | "error">(
    initialAvailabilityFailed ? "error" : "idle"
  );
  const requestSequence = useRef(0);
  const categories = [...new Set(rooms.map((room) => room.category))];
  const facts = catalogueFacts(rooms);
  const filtered = rooms.filter(
    (room) =>
      (category === "all" || room.category === category) &&
      (partySize === 0 || (room.minPlayers <= partySize && room.maxPlayers >= partySize))
  );

  function updateUrl(nextCategory: string, nextParty: number) {
    const params = new URLSearchParams();
    if (nextCategory !== "all") params.set("category", nextCategory);
    if (nextParty) params.set("party", String(nextParty));
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }

  async function updateParty(nextParty: number) {
    setPartySize(nextParty);
    updateUrl(category, nextParty);
    const partyForAvailability = nextParty || facts?.commonPartySize;
    if (!partyForAvailability) return;
    const requestId = ++requestSequence.current;
    setAvailabilityParty(partyForAvailability);
    setAvailabilityState("loading");
    try {
      const response = await api.availability(availabilityDate, partyForAvailability, locale);
      if (requestId !== requestSequence.current) return;
      setAvailability(response);
      setAvailabilityState("idle");
    } catch {
      if (requestId !== requestSequence.current) return;
      setAvailability(null);
      setAvailabilityState("error");
    }
  }

  return (
    <div className="experience-catalogue">
      <form className="catalogue-filter" onSubmit={(event) => event.preventDefault()}>
        <p>{copy.discovery.filter}</p>
        <label>
          <span>{copy.rooms.kicker}</span>
          <select
            name="category"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              updateUrl(event.target.value, partySize);
            }}
          >
            <option value="all">{copy.discovery.all}</option>
            {categories.map((item) => (
              <option value={item} key={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{copy.discovery.groupFit}</span>
          <select
            name="party"
            value={partySize}
            onChange={(event) => {
              const nextParty = Number(event.target.value);
              void updateParty(nextParty);
            }}
          >
            <option value={0}>{copy.discovery.anyGroup}</option>
            {(facts?.partySizes ?? []).map((size) => (
              <option value={size} key={size}>
                {formatNumber(size, locale)} {copy.rooms.players}
              </option>
            ))}
          </select>
        </label>
        <strong aria-live="polite">
          {formatNumber(filtered.length, locale)} {copy.discovery.results}
        </strong>
      </form>
      {availabilityState === "error" && (
        <p className="notice catalogue-availability-notice" role="status">
          {copy.discovery.availabilityUnavailable}
        </p>
      )}
      {filtered.length ? (
        <div className="room-grid catalogue-room-grid">
          {filtered.map((room, index) => {
            const group = availability?.rooms.find((item) => item.room.id === room.id);
            const slot =
              group?.slots.find(
                (item) =>
                  item.status === "AVAILABLE" || (item.status === "PHONE_ONLY" && Boolean(phone))
              ) ?? null;
            return (
              <RoomCard
                room={room}
                locale={locale}
                priority={index === 0}
                headingLevel="h2"
                availability={
                  availabilityState === "error" || !availabilityParty
                    ? undefined
                    : {
                        partySize: availabilityParty,
                        timezone: availability?.timezone ?? "Africa/Tunis",
                        slot,
                        loading: availabilityState === "loading",
                      }
                }
                key={room.id}
              />
            );
          })}
        </div>
      ) : (
        <p className="notice">{copy.discovery.noMatches}</p>
      )}
    </div>
  );
}
