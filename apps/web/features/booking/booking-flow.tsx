"use client";

import type {
  AvailabilityResponse,
  AvailabilitySlot,
  Locale,
  RoomSummary,
} from "@venuepilot/contracts";
import { ArrowRight, Check, Phone, RefreshCw } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { dictionary } from "@/i18n/dictionaries";
import { formatMoney, formatNumber, formatSessionDate, formatSessionTime } from "@/lib/format";
import { imageForMedia } from "@/lib/media";
import { ApiError, api } from "@/services";
import { BookingLocalePicker, DateStrip, PartyPicker } from "./booking-selectors";

type Selected = { room: RoomSummary; slot: AvailabilitySlot };
type ErrorKind = "none" | "conflict" | "daily-limit" | "generic";
type ContactDraft = { fullName: string; email: string; phone: string; note: string };

export function BookingFlow({
  locale,
  firstDate,
  lastDate,
  initialDate,
  initialParty,
  initialSlot,
  initialRoom,
  initialAvailability,
  minPartySize,
  maxPartySize,
  phone,
}: {
  locale: Locale;
  firstDate: string;
  lastDate: string;
  initialDate: string;
  initialParty: number;
  initialSlot?: string;
  initialRoom?: string;
  initialAvailability: AvailabilityResponse | null;
  minPartySize: number;
  maxPartySize: number;
  phone?: string;
}) {
  const copy = dictionary(locale);
  const router = useRouter();
  const initialSelectionValid = Boolean(
    initialSlot &&
      initialAvailability?.rooms.some(
        (group) =>
          (!initialRoom || group.room.id === initialRoom) &&
          group.slots.some((slot) => slot.id === initialSlot && slot.status === "AVAILABLE")
      )
  );
  const [date, setDate] = useState(initialDate);
  const [partySize, setPartySize] = useState(initialParty);
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(
    initialAvailability
  );
  const [selectedId, setSelectedId] = useState(initialSelectionValid ? (initialSlot ?? "") : "");
  const [hasChosen, setHasChosen] = useState(initialSelectionValid);
  const [compareRooms, setCompareRooms] = useState(!initialRoom);
  const [showAllRooms, setShowAllRooms] = useState(false);
  const [expandedRooms, setExpandedRooms] = useState<Set<string>>(new Set());
  const [searchState, setSearchState] = useState<"idle" | "loading" | "error">(
    initialAvailability ? "idle" : "error"
  );
  const [submitState, setSubmitState] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const [errorKind, setErrorKind] = useState<ErrorKind>("none");
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [contactDraft, setContactDraft] = useState<ContactDraft>({
    fullName: "",
    email: "",
    phone: "",
    note: "",
  });
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const requestSequence = useRef(0);
  const idempotencyKeyRef = useRef<string | null>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo<Selected | null>(() => {
    for (const group of availability?.rooms ?? []) {
      const slot = group.slots.find(
        (item) => item.id === selectedId && item.status === "AVAILABLE"
      );
      if (slot) return { room: group.room, slot };
    }
    return null;
  }, [availability, selectedId]);

  const eligibleGroups = useMemo(() => {
    const groups = (availability?.rooms ?? [])
      .map((group) => ({
        ...group,
        actionable: group.slots.filter(
          (slot) => slot.status === "AVAILABLE" || (slot.status === "PHONE_ONLY" && Boolean(phone))
        ),
      }))
      .filter((group) => group.actionable.length > 0)
      .sort((left, right) => {
        if (left.room.id === initialRoom) return -1;
        if (right.room.id === initialRoom) return 1;
        return (
          new Date(left.actionable[0]?.startsAt ?? 0).getTime() -
          new Date(right.actionable[0]?.startsAt ?? 0).getTime()
        );
      });
    if (initialRoom && !compareRooms)
      return groups.filter((group) => group.room.id === initialRoom);
    return showAllRooms ? groups : groups.slice(0, 4);
  }, [availability, compareRooms, initialRoom, phone, showAllRooms]);

  function syncUrl(nextDate: string, nextParty: number, nextSlot = "", room = initialRoom ?? "") {
    const params = new URLSearchParams();
    params.set("date", nextDate);
    params.set("party", String(nextParty));
    if (room) params.set("room", room);
    if (nextSlot) params.set("slot", nextSlot);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }

  async function search(nextDate = date, nextParty = partySize) {
    const requestId = ++requestSequence.current;
    setSearchState("loading");
    setError("");
    setErrorKind("none");
    setDate(nextDate);
    setPartySize(nextParty);
    try {
      const response = await api.availability(nextDate, nextParty, locale);
      if (requestId !== requestSequence.current) return;
      setAvailability(response);
      const selectedStillExists = response.rooms.some((group) =>
        group.slots.some((slot) => slot.id === selectedId && slot.status === "AVAILABLE")
      );
      if (!selectedStillExists) {
        setSelectedId("");
        setHasChosen(false);
      }
      syncUrl(nextDate, nextParty, selectedStillExists ? selectedId : "");
      setSearchState("idle");
    } catch {
      if (requestId !== requestSequence.current) return;
      setAvailability(null);
      setSelectedId("");
      setHasChosen(false);
      setSearchState("error");
    }
  }

  function chooseSlot(room: RoomSummary, slot: AvailabilitySlot) {
    idempotencyKeyRef.current = null;
    setSelectedId(slot.id);
    setHasChosen(true);
    setError("");
    setErrorKind("none");
    setPhoneInvalid(false);
    syncUrl(date, partySize, slot.id, room.id);
  }

  async function refreshAfterConflict() {
    setSearchState("loading");
    try {
      setAvailability(await api.availability(date, partySize, locale));
      setSelectedId("");
      syncUrl(date, partySize);
      setSearchState("idle");
    } catch {
      setSearchState("error");
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) {
      setError(copy.booking.noSelection);
      setErrorKind("generic");
      return;
    }
    const form = new FormData(event.currentTarget);
    const idempotencyKey = idempotencyKeyRef.current ?? crypto.randomUUID();
    idempotencyKeyRef.current = idempotencyKey;
    setSubmitState("loading");
    setError("");
    setErrorKind("none");
    setPhoneInvalid(false);
    try {
      const result = await api.createBooking(
        {
          slotId: selected.slot.id,
          partySize,
          locale,
          contact: {
            fullName: String(form.get("fullName")),
            email: String(form.get("email")),
            phone: String(form.get("phone")),
          },
          note: String(form.get("note") || "") || undefined,
        },
        idempotencyKey
      );
      router.push(
        `/${locale}/reservation/confirmation?reference=${encodeURIComponent(result.booking.reference)}&token=${encodeURIComponent(result.manageToken)}`
      );
    } catch (caught) {
      setSubmitState("error");
      if (caught instanceof ApiError && caught.code === "SLOT_UNAVAILABLE") {
        setError(copy.booking.slotConflict);
        setErrorKind("conflict");
        await refreshAfterConflict();
      } else if (caught instanceof ApiError && caught.code === "CUSTOMER_DAILY_LIMIT") {
        setError(copy.booking.dailyLimit);
        setErrorKind("daily-limit");
      } else if (caught instanceof ApiError && caught.code === "INVALID_PHONE") {
        setError(copy.booking.invalidPhone);
        setErrorKind("generic");
        setPhoneInvalid(true);
        phoneInputRef.current?.focus();
      } else {
        setError(copy.booking.genericError);
        setErrorKind("generic");
      }
    }
  }

  const allEligibleCount = (availability?.rooms ?? []).filter((group) =>
    group.slots.some(
      (slot) => slot.status === "AVAILABLE" || (slot.status === "PHONE_ONLY" && Boolean(phone))
    )
  ).length;
  const actionableSlotCount = (availability?.rooms ?? []).reduce(
    (count, group) =>
      count +
      group.slots.filter(
        (slot) => slot.status === "AVAILABLE" || (slot.status === "PHONE_ONLY" && Boolean(phone))
      ).length,
    0
  );
  const searchAnnouncement =
    searchState === "loading"
      ? copy.finder.loading
      : searchState === "error"
        ? copy.finder.error
        : availability
          ? copy.finder.resultsSummary
              .replace("{slots}", formatNumber(actionableSlotCount, locale))
              .replace("{rooms}", formatNumber(allEligibleCount, locale))
          : "";
  const phoneHref = phone ? `tel:${phone.replaceAll(" ", "")}` : undefined;

  return (
    <div className="booking-layout booking-journey">
      <section className="booking-controls" aria-labelledby="booking-choose-title">
        <div className="booking-stage-heading">
          <p className="overline">{copy.booking.stepChoose}</p>
          <h2 id="booking-choose-title">{copy.booking.chooseTitle}</h2>
        </div>
        <DateStrip
          locale={locale}
          firstDate={firstDate}
          lastDate={lastDate}
          value={date}
          idPrefix="booking"
          onChange={(nextDate) => void search(nextDate, partySize)}
          disabled={searchState === "loading"}
        />
        <div className="booking-secondary-selectors">
          <PartyPicker
            locale={locale}
            value={partySize}
            min={minPartySize}
            max={maxPartySize}
            onChange={(nextParty) => void search(date, nextParty)}
            disabled={searchState === "loading"}
          />
          <BookingLocalePicker
            locale={locale}
            hrefFor={(nextLocale) => {
              const params = new URLSearchParams({ date, party: String(partySize) });
              if (initialRoom) params.set("room", initialRoom);
              if (selectedId) params.set("slot", selectedId);
              return `/${nextLocale}/reservation?${params.toString()}`;
            }}
          />
        </div>

        {initialRoom && !compareRooms && (
          <div className="scoped-booking-note">
            <Check size={17} aria-hidden="true" />
            <p>{copy.booking.scoped}</p>
            <button type="button" onClick={() => setCompareRooms(true)}>
              {copy.booking.compare}
            </button>
          </div>
        )}

        <div className="booking-stage-heading booking-session-heading">
          <p className="overline">{copy.booking.stepSession}</p>
          <h2 id="booking-session-title">{copy.booking.sessionTitle}</h2>
        </div>
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {searchAnnouncement}
        </p>
        <section
          className="availability-results booking-results"
          aria-labelledby="booking-session-title"
        >
          {searchState === "loading" && <p className="finder-message">{copy.finder.loading}</p>}
          {searchState === "error" && (
            <div className="finder-empty">
              <p>{copy.finder.error}</p>
              <button type="button" onClick={() => void search()}>
                <RefreshCw size={15} aria-hidden="true" /> {copy.booking.retryAvailability}
              </button>
            </div>
          )}
          {availability && eligibleGroups.length === 0 && (
            <div className="finder-empty">
              <p>{copy.finder.empty}</p>
              {phoneHref && (
                <a href={phoneHref}>
                  <Phone size={15} aria-hidden="true" /> {copy.finder.callToBook}
                </a>
              )}
            </div>
          )}
          {eligibleGroups.map(({ room, actionable }, roomIndex) => {
            const isExpanded = expandedRooms.has(room.id);
            const visibleSlots = isExpanded ? actionable : actionable.slice(0, 3);
            const roomImage = imageForMedia(room.heroMedia);
            return (
              <article className="booking-room-choice" key={room.id}>
                <div className="booking-room-image">
                  <Image
                    src={roomImage.src}
                    alt=""
                    fill
                    loading={roomIndex === 0 ? "eager" : "lazy"}
                    fetchPriority={roomIndex === 0 ? "high" : "auto"}
                    sizes="(max-width: 720px) 32vw, 170px"
                  />
                  {roomImage.isFallback && (
                    <span className="room-media-state">{copy.rooms.visualUnavailable}</span>
                  )}
                </div>
                <div className="booking-room-content">
                  <div className="booking-room-head">
                    <div>
                      <p>{room.category}</p>
                      <h3>{room.name}</h3>
                    </div>
                    <span>
                      {formatNumber(room.minPlayers, locale)}–
                      {formatNumber(room.maxPlayers, locale)} {copy.rooms.players}
                    </span>
                  </div>
                  <div className="booking-time-grid" id={`booking-times-${room.id}`}>
                    {visibleSlots.map((slot) => {
                      const time = formatSessionTime(
                        slot.startsAt,
                        locale,
                        availability?.timezone ?? "Africa/Tunis"
                      );
                      if (slot.status === "PHONE_ONLY") {
                        return (
                          <a className="session-ticket" href={phoneHref} key={slot.id}>
                            <strong>{time}</strong>
                            <span>{copy.common.call}</span>
                          </a>
                        );
                      }
                      return (
                        <button
                          type="button"
                          className="session-ticket"
                          data-selected={selectedId === slot.id}
                          aria-pressed={selectedId === slot.id}
                          onClick={() => chooseSlot(room, slot)}
                          key={slot.id}
                        >
                          <strong>{time}</strong>
                          <span>{copy.finder.available}</span>
                        </button>
                      );
                    })}
                  </div>
                  {actionable.length > 3 && (
                    <button
                      className="text-action"
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={`booking-times-${room.id}`}
                      onClick={() => {
                        const next = new Set(expandedRooms);
                        if (isExpanded) next.delete(room.id);
                        else next.add(room.id);
                        setExpandedRooms(next);
                      }}
                    >
                      {isExpanded
                        ? copy.finder.fewerTimes
                        : copy.finder.moreTimesCount.replace(
                            "{count}",
                            String(actionable.length - visibleSlots.length)
                          )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          {compareRooms && allEligibleCount > eligibleGroups.length && (
            <button
              className="button booking-more-rooms"
              type="button"
              onClick={() => setShowAllRooms(true)}
            >
              {copy.finder.compareRooms}
            </button>
          )}
        </section>
      </section>

      <aside
        className="booking-summary"
        aria-label={copy.booking.selected}
        aria-live="polite"
        data-empty={!selected}
      >
        {selected ? (
          <>
            <p className="overline">{copy.booking.summaryTitle}</p>
            <Image
              src={imageForMedia(selected.room.heroMedia).src}
              alt=""
              width={640}
              height={400}
            />
            <h3>{selected.room.name}</h3>
            <p className="summary-date">
              {formatSessionDate(
                selected.slot.startsAt,
                locale,
                availability?.timezone ?? "Africa/Tunis"
              )}
            </p>
            <dl className="booking-facts">
              <div>
                <dt>{copy.finder.party}</dt>
                <dd>
                  {formatNumber(partySize, locale)} {copy.rooms.players}
                </dd>
              </div>
              <div>
                <dt>{copy.booking.language}</dt>
                <dd>{locale.toUpperCase()}</dd>
              </div>
              <div>
                <dt>{copy.booking.unitPrice}</dt>
                <dd>{formatMoney(selected.slot.quote.unitPrice, locale)}</dd>
              </div>
              <div>
                <dt>{copy.booking.total}</dt>
                <dd>{formatMoney(selected.slot.quote.totalPrice, locale)}</dd>
              </div>
            </dl>
            <p className="summary-price-equation">
              {formatNumber(partySize, locale)} ×{" "}
              {formatMoney(selected.slot.quote.unitPrice, locale)} ={" "}
              <strong>{formatMoney(selected.slot.quote.totalPrice, locale)}</strong>
            </p>
            <p className="summary-notice">{copy.booking.requestNotice}</p>
            <a className="button button-primary summary-continue" href="#booking-details">
              {copy.booking.continue}
            </a>
            <a className="summary-edit" href="#booking-choose-title">
              {copy.booking.editSelection}
            </a>
          </>
        ) : (
          <p className="muted">{copy.booking.noSelection}</p>
        )}
      </aside>

      {hasChosen ? (
        <form
          className="form-grid booking-details-form"
          id="booking-details"
          onInput={() => {
            idempotencyKeyRef.current = null;
          }}
          onSubmit={submit}
        >
          <div className="booking-stage-heading form-field full">
            <p className="overline">{copy.booking.stepDetails}</p>
            <h2>{copy.booking.details}</h2>
          </div>
          <label className="form-field">
            <span>{copy.booking.name}</span>
            <input
              className="input"
              name="fullName"
              autoComplete="name"
              minLength={2}
              value={contactDraft.fullName}
              onChange={(event) =>
                setContactDraft((draft) => ({ ...draft, fullName: event.target.value }))
              }
              required
            />
          </label>
          <label className="form-field">
            <span>{copy.booking.email}</span>
            <input
              className="input"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              value={contactDraft.email}
              onChange={(event) =>
                setContactDraft((draft) => ({ ...draft, email: event.target.value }))
              }
              required
            />
          </label>
          <label className="form-field full">
            <span>{copy.booking.phone}</span>
            <input
              ref={phoneInputRef}
              className="input"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              minLength={8}
              value={contactDraft.phone}
              aria-invalid={phoneInvalid}
              aria-describedby={phoneInvalid ? "booking-phone-error" : undefined}
              onChange={(event) => {
                setContactDraft((draft) => ({ ...draft, phone: event.target.value }));
                setPhoneInvalid(false);
              }}
              required
            />
            {phoneInvalid && (
              <small className="field-error" id="booking-phone-error">
                {copy.booking.invalidPhone}
              </small>
            )}
          </label>
          <label className="form-field full">
            <span>{copy.booking.note}</span>
            <textarea
              className="input"
              name="note"
              maxLength={500}
              value={contactDraft.note}
              onChange={(event) =>
                setContactDraft((draft) => ({ ...draft, note: event.target.value }))
              }
            />
          </label>
          <button
            className="button button-primary form-field full booking-submit"
            type="submit"
            disabled={submitState === "loading" || !selected}
          >
            {submitState === "loading" ? copy.booking.submitting : copy.booking.submit}
            <ArrowRight className="directional-icon" size={16} aria-hidden="true" />
          </button>
          {error && !phoneInvalid && (
            <div className="booking-error form-field full" role="alert" data-kind={errorKind}>
              <p>{error}</p>
              {errorKind === "daily-limit" && phoneHref && (
                <a href={phoneHref}>
                  <Phone size={15} aria-hidden="true" /> {copy.booking.manage}
                </a>
              )}
            </div>
          )}
        </form>
      ) : (
        <p className="booking-details-form booking-details-prompt">{copy.booking.noSelection}</p>
      )}

      {selected && (
        <div className="mobile-booking-bar" data-expanded={mobileSummaryOpen}>
          <button
            className="mobile-summary-toggle"
            type="button"
            aria-expanded={mobileSummaryOpen}
            aria-controls="mobile-booking-summary"
            onClick={() => setMobileSummaryOpen((open) => !open)}
          >
            <span className="mobile-summary-copy">
              <span>{selected.room.name}</span>
              <strong>
                {formatSessionTime(
                  selected.slot.startsAt,
                  locale,
                  availability?.timezone ?? "Africa/Tunis"
                )}
                {" · "}
                {formatMoney(selected.slot.quote.totalPrice, locale)}
              </strong>
            </span>
            <small>{mobileSummaryOpen ? copy.booking.hideSummary : copy.booking.showSummary}</small>
          </button>
          {mobileSummaryOpen && (
            <div className="mobile-summary-panel" id="mobile-booking-summary">
              <p>
                {formatSessionDate(
                  selected.slot.startsAt,
                  locale,
                  availability?.timezone ?? "Africa/Tunis"
                )}
              </p>
              <p>
                {formatNumber(partySize, locale)} {copy.rooms.players} · {locale.toUpperCase()}
              </p>
              <strong>
                {formatNumber(partySize, locale)} ×{" "}
                {formatMoney(selected.slot.quote.unitPrice, locale)} ={" "}
                {formatMoney(selected.slot.quote.totalPrice, locale)}
              </strong>
              <a href="#booking-choose-title">{copy.booking.editSelection}</a>
            </div>
          )}
          <a className="button button-primary" href="#booking-details">
            {copy.booking.continue}
          </a>
        </div>
      )}
    </div>
  );
}
