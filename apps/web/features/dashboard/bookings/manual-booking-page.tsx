"use client";

import {
  type AvailabilityResponse,
  type AvailabilitySlot,
  availabilityResponseSchema,
  type Locale,
  type RoomSummary,
  roomSummaryListSchema,
} from "@venuepilot/contracts";
import { ArrowLeft, ArrowRight, Check, Clock3, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import {
  formatDate,
  formatMoney,
  formatTime,
  localBusinessDate,
  useStaffResource,
} from "@/features/dashboard/modules/resource";
import {
  ModuleHeader,
  PermissionNote,
  ResourceState,
  styles,
} from "@/features/dashboard/modules/shared";
import { StaffApiError, staffApi } from "@/services/staff-api";
import { manualBookingError } from "./manual-booking-error";

export function ManualBookingPage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const permitted = can("booking:write");
  const roomsResource = useStaffResource<RoomSummary[]>(
    permitted ? "/public/rooms?locale=fr" : null,
    roomSummaryListSchema
  );
  const [date, setDate] = useState(localBusinessDate);
  const [roomId, setRoomId] = useState("");
  const [partySize, setPartySize] = useState<number | null>(null);
  const [slotId, setSlotId] = useState("");
  const [locale, setLocale] = useState<Locale>("fr");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  const rooms = roomsResource.data ?? [];
  const selectedRoom = rooms.find((room) => room.id === roomId) ?? null;
  const validPartySize = Boolean(
    selectedRoom &&
      partySize !== null &&
      Number.isInteger(partySize) &&
      partySize >= selectedRoom.minPlayers &&
      partySize <= selectedRoom.maxPlayers
  );
  const availabilityPath =
    permitted && date && validPartySize
      ? `/public/availability?date=${encodeURIComponent(date)}&partySize=${partySize}&locale=fr`
      : null;
  const availability = useStaffResource<AvailabilityResponse>(
    availabilityPath,
    availabilityResponseSchema
  );
  const roomAvailability = availability.data?.rooms.find((entry) => entry.room.id === roomId);
  const actionableSlots =
    roomAvailability?.slots.filter(
      (slot) => slot.status === "AVAILABLE" || slot.status === "PHONE_ONLY"
    ) ?? [];
  const selectedSlot = actionableSlots.find((slot) => slot.id === slotId) ?? null;

  useEffect(() => {
    if (slotId && availability.data && !selectedSlot) setSlotId("");
  }, [availability.data, selectedSlot, slotId]);

  function resetSubmission() {
    idempotencyKey.current = null;
    setError(null);
  }

  function chooseRoom(room: RoomSummary) {
    setRoomId(room.id);
    setPartySize(room.minPlayers);
    setSlotId("");
    resetSubmission();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRoom || !selectedSlot || partySize === null) {
      setError("Choisissez une salle, la taille du groupe et un créneau avant de continuer.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const key = idempotencyKey.current ?? crypto.randomUUID();
    idempotencyKey.current = key;
    setPending(true);
    setError(null);
    try {
      const response = await staffApi.createBooking(
        {
          slotId: selectedSlot.id,
          partySize,
          locale,
          contact: {
            fullName: String(form.get("fullName") ?? "").trim(),
            email: String(form.get("email") ?? "").trim(),
            phone: String(form.get("phone") ?? "").trim(),
          },
          note: String(form.get("note") ?? "").trim() || undefined,
        },
        key
      );
      router.push(`/dashboard/bookings/${encodeURIComponent(response.booking.reference)}`);
    } catch (caught) {
      setError(manualBookingError(caught));
      if (caught instanceof StaffApiError && caught.code === "SLOT_UNAVAILABLE") {
        setSlotId("");
        availability.refresh();
      }
      setPending(false);
    }
  }

  if (!permitted) {
    return (
      <div className={styles.page}>
        <ModuleHeader title="Nouvelle réservation" description="Création manuelle." />
        <PermissionNote>Votre compte ne permet pas de créer une réservation.</PermissionNote>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} href="/dashboard/bookings">
        <ArrowLeft aria-hidden="true" /> Réservations
      </Link>
      <ModuleHeader
        title="Nouvelle réservation"
        description="Le serveur applique les mêmes règles de disponibilité, capacité, tarif et limite quotidienne que le site public."
      />

      <ol className={styles.steps} aria-label="Étapes de création">
        <Step number={1} label="Date" done={Boolean(date)} />
        <Step number={2} label="Salle" done={Boolean(selectedRoom)} />
        <Step number={3} label="Joueurs" done={validPartySize} />
        <Step number={4} label="Créneau" done={Boolean(selectedSlot)} />
        <Step number={5} label="Client" done={false} />
      </ol>

      <ResourceState
        loading={roomsResource.loading}
        error={roomsResource.error}
        empty={Boolean(roomsResource.data && rooms.length === 0)}
        emptyTitle="Aucune salle réservable"
        emptyMessage="Publiez une salle avant de créer une réservation."
        retry={roomsResource.refresh}
      >
        <form className={styles.manualLayout} onSubmit={submit} onInput={resetSubmission}>
          <div className={styles.stack}>
            <section className={styles.panel}>
              <header className={styles.panelHeader}>
                <div>
                  <p className={styles.eyebrow}>Étape 1</p>
                  <h2 className={styles.panelTitle}>Date</h2>
                </div>
              </header>
              <div className={styles.panelBody}>
                <label className={styles.field} htmlFor="manual-date">
                  <span>Date de la session</span>
                  <input
                    className={styles.input}
                    id="manual-date"
                    type="date"
                    min={localBusinessDate()}
                    value={date}
                    onChange={(event) => {
                      setDate(event.target.value);
                      setSlotId("");
                      resetSubmission();
                    }}
                    required
                  />
                </label>
              </div>
            </section>

            <section className={styles.panel}>
              <header className={styles.panelHeader}>
                <div>
                  <p className={styles.eyebrow}>Étape 2</p>
                  <h2 className={styles.panelTitle}>Salle</h2>
                </div>
              </header>
              <div className={styles.roomChoiceGrid}>
                {rooms.map((room) => (
                  <button
                    className={styles.roomChoice}
                    type="button"
                    aria-pressed={room.id === roomId}
                    key={room.id}
                    onClick={() => chooseRoom(room)}
                  >
                    <span>
                      <strong>{room.name}</strong>
                      <small>{room.category}</small>
                    </span>
                    <span>
                      <UsersRound aria-hidden="true" /> {room.minPlayers}–{room.maxPlayers}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {selectedRoom ? (
              <section className={styles.panel}>
                <header className={styles.panelHeader}>
                  <div>
                    <p className={styles.eyebrow}>Étape 3</p>
                    <h2 className={styles.panelTitle}>Joueurs</h2>
                  </div>
                </header>
                <div className={styles.panelBody}>
                  <label className={styles.field} htmlFor="manual-party">
                    <span>
                      Taille du groupe · {selectedRoom.minPlayers} à {selectedRoom.maxPlayers}
                    </span>
                    <input
                      className={styles.input}
                      id="manual-party"
                      type="number"
                      inputMode="numeric"
                      min={selectedRoom.minPlayers}
                      max={selectedRoom.maxPlayers}
                      value={partySize ?? ""}
                      onChange={(event) => {
                        setPartySize(event.target.value ? Number(event.target.value) : null);
                        setSlotId("");
                        resetSubmission();
                      }}
                      required
                    />
                  </label>
                </div>
              </section>
            ) : null}

            {validPartySize ? (
              <section className={styles.panel}>
                <header className={styles.panelHeader}>
                  <div>
                    <p className={styles.eyebrow}>Étape 4</p>
                    <h2 className={styles.panelTitle}>Créneau</h2>
                    <p className={styles.panelMeta}>
                      {formatDate(`${date}T12:00:00Z`, {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      })}{" "}
                      · {selectedRoom?.name}
                    </p>
                  </div>
                </header>
                <ResourceState
                  loading={availability.loading}
                  error={availability.error}
                  empty={Boolean(availability.data && actionableSlots.length === 0)}
                  emptyTitle="Aucun créneau disponible"
                  emptyMessage="Choisissez une autre date ou une autre salle."
                  retry={availability.refresh}
                >
                  <div className={styles.slotGrid}>
                    {actionableSlots.map((slot) => (
                      <SlotButton
                        slot={slot}
                        selected={slot.id === slotId}
                        key={slot.id}
                        onSelect={() => {
                          setSlotId(slot.id);
                          resetSubmission();
                        }}
                      />
                    ))}
                  </div>
                </ResourceState>
              </section>
            ) : null}

            {selectedSlot ? (
              <section className={styles.panel}>
                <header className={styles.panelHeader}>
                  <div>
                    <p className={styles.eyebrow}>Étape 5</p>
                    <h2 className={styles.panelTitle}>Client</h2>
                  </div>
                </header>
                <div className={`${styles.panelBody} ${styles.formGrid}`}>
                  <label className={styles.field} htmlFor="manual-name">
                    <span>Nom complet</span>
                    <input
                      className={styles.input}
                      id="manual-name"
                      name="fullName"
                      autoComplete="name"
                      minLength={2}
                      maxLength={120}
                      required
                    />
                  </label>
                  <label className={styles.field} htmlFor="manual-phone">
                    <span>Téléphone</span>
                    <input
                      className={styles.input}
                      id="manual-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      minLength={8}
                      maxLength={24}
                      required
                    />
                  </label>
                  <label className={styles.field} htmlFor="manual-email">
                    <span>E-mail</span>
                    <input
                      className={styles.input}
                      id="manual-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      maxLength={254}
                      required
                    />
                  </label>
                  <label className={styles.field} htmlFor="manual-locale">
                    <span>Langue du client</span>
                    <select
                      className={styles.select}
                      id="manual-locale"
                      value={locale}
                      onChange={(event) => {
                        setLocale(event.target.value as Locale);
                        resetSubmission();
                      }}
                    >
                      <option value="fr">Français</option>
                      <option value="en">Anglais</option>
                      <option value="ar">Arabe</option>
                    </select>
                  </label>
                  <label className={`${styles.field} ${styles.full}`} htmlFor="manual-note">
                    <span>Note client (facultatif)</span>
                    <textarea
                      className={styles.textarea}
                      id="manual-note"
                      name="note"
                      maxLength={500}
                    />
                  </label>
                </div>
              </section>
            ) : null}
          </div>

          <aside className={styles.manualSummary}>
            <section className={styles.panel}>
              <header className={styles.panelHeader}>
                <div>
                  <p className={styles.eyebrow}>Vérification</p>
                  <h2 className={styles.panelTitle}>Récapitulatif</h2>
                </div>
              </header>
              <div className={styles.panelBody}>
                {selectedRoom && selectedSlot && partySize !== null ? (
                  <>
                    <dl className={styles.dataList}>
                      <Detail label="Salle" value={selectedRoom.name} />
                      <Detail
                        label="Date"
                        value={formatDate(selectedSlot.startsAt, {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      />
                      <Detail
                        label="Horaire"
                        value={`${formatTime(selectedSlot.startsAt)}–${formatTime(selectedSlot.endsAt)}`}
                      />
                      <Detail label="Joueurs" value={String(partySize)} />
                      <Detail
                        label="Par joueur"
                        value={formatMoney(
                          selectedSlot.quote.unitPrice.amount,
                          selectedSlot.quote.unitPrice.currency
                        )}
                      />
                      <Detail
                        label="Total"
                        value={formatMoney(
                          selectedSlot.quote.totalPrice.amount,
                          selectedSlot.quote.totalPrice.currency
                        )}
                      />
                    </dl>
                    <p className={styles.notice}>
                      Le serveur vérifiera à nouveau la disponibilité et le tarif au moment de la
                      création.
                    </p>
                    {error ? (
                      <div className={styles.error} role="alert">
                        {error}
                      </div>
                    ) : null}
                    <button
                      className={`${styles.button} ${styles.primary} ${styles.submitWide}`}
                      type="submit"
                      disabled={pending}
                    >
                      {pending ? "Création…" : "Créer la réservation"}{" "}
                      {!pending ? <ArrowRight aria-hidden="true" /> : null}
                    </button>
                  </>
                ) : (
                  <p className={styles.help}>
                    Complétez la date, la salle, le groupe et le créneau pour afficher le tarif.
                  </p>
                )}
              </div>
            </section>
          </aside>
        </form>
      </ResourceState>
    </div>
  );
}

function Step({ number, label, done }: { number: number; label: string; done: boolean }) {
  return (
    <li data-done={done}>
      <span>{done ? <Check aria-hidden="true" /> : number}</span>
      {label}
    </li>
  );
}

function SlotButton({
  slot,
  selected,
  onSelect,
}: {
  slot: AvailabilitySlot;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button className={styles.slotChoice} type="button" aria-pressed={selected} onClick={onSelect}>
      <Clock3 aria-hidden="true" />
      <strong>{formatTime(slot.startsAt)}</strong>
      <span>{slot.status === "PHONE_ONLY" ? "Réservation staff" : "Disponible"}</span>
    </button>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.dataItem}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
