"use client";

import type { AvailabilityResponse, Locale } from "@venuepilot/contracts";
import { ArrowRight, Phone } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { dictionary } from "@/i18n/dictionaries";
import { formatNumber, formatSessionTime } from "@/lib/format";
import { api } from "@/services";
import { BookingLocalePicker } from "./booking-selectors";

export function AvailabilityFinder({
  locale,
  initialDate,
  firstDate = initialDate,
  lastDate,
  initialParty,
  initialResult = null,
  initialError = false,
  roomId,
  localeSuffix = "",
  compact = false,
  minPartySize,
  maxPartySize,
  phone,
}: {
  locale: Locale;
  initialDate: string;
  firstDate?: string;
  lastDate: string;
  initialParty: number;
  initialResult?: AvailabilityResponse | null;
  initialError?: boolean;
  roomId?: string;
  localeSuffix?: string;
  compact?: boolean;
  minPartySize: number;
  maxPartySize: number;
  phone?: string;
}) {
  const copy = dictionary(locale);
  const [date, setDate] = useState(initialDate);
  const [partySize, setPartySize] = useState(initialParty);
  const [result, setResult] = useState<AvailabilityResponse | null>(initialResult);
  const [state, setState] = useState<"idle" | "loading" | "error">(initialError ? "error" : "idle");
  const [hasSearched, setHasSearched] = useState(Boolean(initialResult) || initialError);
  const requestSequence = useRef(0);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    const requestId = ++requestSequence.current;
    setState("loading");
    setHasSearched(true);
    try {
      const response = await api.availability(date, partySize, locale);
      if (requestId !== requestSequence.current) return;
      setResult(response);
      const params = new URLSearchParams({ date, party: String(partySize) });
      window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
      setState("idle");
    } catch {
      if (requestId !== requestSequence.current) return;
      setResult(null);
      setState("error");
    }
  }

  const matchingGroups = (result?.rooms ?? [])
    .filter(({ room }) => !roomId || room.id === roomId)
    .map((group) => ({
      ...group,
      actionable: group.slots.filter(
        (slot) => slot.status === "AVAILABLE" || (slot.status === "PHONE_ONLY" && Boolean(phone))
      ),
    }))
    .filter((group) => group.actionable.length > 0)
    .sort(
      (left, right) =>
        new Date(left.actionable[0]?.startsAt ?? 0).getTime() -
        new Date(right.actionable[0]?.startsAt ?? 0).getTime()
    );
  const visibleGroups = roomId ? matchingGroups : matchingGroups.slice(0, 2);
  const actionableSlotCount = matchingGroups.reduce(
    (count, group) => count + group.actionable.length,
    0
  );
  const searchAnnouncement = !hasSearched
    ? ""
    : state === "loading"
      ? copy.finder.loading
      : state === "error"
        ? copy.finder.error
        : copy.finder.resultsSummary
            .replace("{slots}", formatNumber(actionableSlotCount, locale))
            .replace("{rooms}", formatNumber(matchingGroups.length, locale));
  const query = new URLSearchParams({ date, party: String(partySize) });
  if (roomId) query.set("room", roomId);

  return (
    <form
      className={`finder-panel booking-command${compact ? " booking-command-compact" : ""}`}
      onSubmit={search}
      aria-busy={state === "loading"}
    >
      <div className="booking-command-fields">
        <label className="command-field" htmlFor={`finder-date-${roomId ?? "home"}`}>
          <span>{copy.finder.date}</span>
          <input
            id={`finder-date-${roomId ?? "home"}`}
            name="date"
            type="date"
            value={date}
            min={firstDate}
            max={lastDate}
            onChange={(event) => setDate(event.target.value)}
            disabled={state === "loading"}
            required
          />
        </label>
        <label className="command-field" htmlFor={`finder-party-${roomId ?? "home"}`}>
          <span>{copy.finder.party}</span>
          <select
            id={`finder-party-${roomId ?? "home"}`}
            name="party"
            value={partySize}
            onChange={(event) => setPartySize(Number(event.target.value))}
            disabled={state === "loading"}
          >
            {Array.from(
              { length: maxPartySize - minPartySize + 1 },
              (_, index) => minPartySize + index
            ).map((size) => (
              <option key={size} value={size}>
                {formatNumber(size, locale)} {copy.rooms.players}
              </option>
            ))}
          </select>
        </label>
        <BookingLocalePicker
          locale={locale}
          hrefFor={(nextLocale) => `/${nextLocale}${localeSuffix}?${query.toString()}`}
        />
        <button
          className="button button-primary command-submit"
          type="submit"
          disabled={state === "loading"}
        >
          {state === "loading" ? copy.finder.loading : copy.finder.search}
          <ArrowRight className="directional-icon" size={16} aria-hidden="true" />
        </button>
      </div>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {searchAnnouncement}
      </p>
      <div className="availability-preview">
        {hasSearched && state === "error" && <p className="finder-message">{copy.finder.error}</p>}
        {hasSearched && result && visibleGroups.length === 0 && (
          <div className="finder-empty">
            <p>{copy.finder.empty}</p>
            {phone && (
              <a href={`tel:${phone.replaceAll(" ", "")}`}>
                <Phone size={15} aria-hidden="true" /> {copy.finder.callToBook}
              </a>
            )}
          </div>
        )}
        {hasSearched && visibleGroups.length > 0 && (
          <>
            <div className="availability-preview-head">
              <span>{roomId ? copy.finder.onlyRoom : copy.finder.nearest}</span>
              <Link href={`/${locale}/reservation?${query.toString()}`}>
                {copy.finder.allResults}{" "}
                <ArrowRight className="directional-icon" size={14} aria-hidden="true" />
              </Link>
            </div>
            <div className="availability-preview-grid">
              {visibleGroups.map(({ room, actionable }) => (
                <article className="availability-preview-room" key={room.id}>
                  <div>
                    <p>{room.category}</p>
                    <p className="preview-room-title">{room.name}</p>
                  </div>
                  <fieldset className="preview-times">
                    <legend className="sr-only">
                      {copy.finder.nearest} · {room.name}
                    </legend>
                    {actionable.slice(0, compact ? 4 : 2).map((slot) => {
                      const time = formatSessionTime(
                        slot.startsAt,
                        locale,
                        result?.timezone ?? "Africa/Tunis"
                      );
                      if (slot.status === "PHONE_ONLY") {
                        return (
                          <a key={slot.id} href={`tel:${phone?.replaceAll(" ", "")}`}>
                            <strong>{time}</strong>
                            <span>{copy.common.call}</span>
                          </a>
                        );
                      }
                      const slotQuery = new URLSearchParams(query);
                      slotQuery.set("room", room.id);
                      slotQuery.set("slot", slot.id);
                      return (
                        <Link key={slot.id} href={`/${locale}/reservation?${slotQuery.toString()}`}>
                          <strong>{time}</strong>
                          <span>{copy.finder.available}</span>
                        </Link>
                      );
                    })}
                  </fieldset>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </form>
  );
}
