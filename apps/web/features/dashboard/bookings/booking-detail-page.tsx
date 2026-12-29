"use client";

import {
  type BookingStatus,
  type StaffBookingDetail,
  staffBookingDetailSchema,
} from "@venuepilot/contracts";
import { ArrowLeft, Mail, MessageSquarePlus, Phone } from "lucide-react";
import Link from "next/link";
import type { FormEvent } from "react";
import { useState } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import {
  formatDate,
  formatMoney,
  formatTime,
  operationalError,
  useStaffResource,
} from "@/features/dashboard/modules/resource";
import {
  ActionDialog,
  ModuleHeader,
  PermissionNote,
  ResourceState,
  styles,
} from "@/features/dashboard/modules/shared";
import { StaffApiError, staffApi } from "@/services/staff-api";
import {
  bookingActionLabel,
  bookingStatusLabel,
  isDestructiveBookingTransition,
} from "./booking-presenter";
import { BookingStatus as BookingStatusBadge } from "./booking-summary";

export function BookingDetailPage({ reference }: { reference: string }) {
  const { can } = useDashboardSession();
  const permitted = can("booking:read");
  const resource = useStaffResource<StaffBookingDetail>(
    permitted ? `/staff/bookings/${encodeURIComponent(reference)}` : null,
    staffBookingDetailSchema,
    { refreshOnFocus: true }
  );
  const [targetStatus, setTargetStatus] = useState<BookingStatus | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  async function submitTransition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const booking = resource.data;
    if (!booking || !targetStatus || !can("booking:write")) return;
    const data = new FormData(event.currentTarget);
    const reason = String(data.get("reason") ?? "").trim();
    setPending(true);
    setActionError(null);
    try {
      await staffApi.transitionBooking(
        booking.reference,
        targetStatus,
        booking.version,
        reason || undefined
      );
      setAnnouncement(`La réservation est maintenant « ${bookingStatusLabel(targetStatus)} ».`);
      setTargetStatus(null);
      resource.refresh();
    } catch (error) {
      setActionError(operationalError(error));
      if (error instanceof StaffApiError && error.status === 409) resource.refresh();
    } finally {
      setPending(false);
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resource.data || !can("booking:write")) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = String(data.get("body") ?? "").trim();
    if (!body) return;
    setPending(true);
    setActionError(null);
    try {
      await staffApi.addBookingNote(resource.data.reference, body);
      form.reset();
      setAnnouncement("La note interne a été ajoutée.");
      resource.refresh();
    } catch (error) {
      setActionError(operationalError(error));
    } finally {
      setPending(false);
    }
  }

  if (!permitted) {
    return (
      <div className={styles.page}>
        <ModuleHeader title="Réservation" description="Détail opérationnel." />
        <PermissionNote>Votre compte ne permet pas de consulter cette réservation.</PermissionNote>
      </div>
    );
  }

  const booking = resource.data;
  const primaryTransition =
    booking?.allowedTransitions.find((status) => !isDestructiveBookingTransition(status)) ?? null;

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} href="/dashboard/bookings">
        <ArrowLeft aria-hidden="true" /> Réservations
      </Link>
      <ModuleHeader
        title={booking ? booking.reference : reference}
        description={
          booking
            ? `${booking.room.name} · ${formatDate(booking.startsAt, { weekday: "long", day: "numeric", month: "long" })} à ${formatTime(booking.startsAt)}`
            : "Chargement de la réservation…"
        }
        actions={booking ? <BookingStatusBadge status={booking.status} /> : null}
      />

      {announcement ? (
        <div className={styles.notice} role="status" aria-live="polite">
          {announcement}
        </div>
      ) : null}
      {actionError && !targetStatus ? (
        <div className={styles.error} role="alert">
          {actionError}
        </div>
      ) : null}

      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={!booking}
        emptyTitle="Réservation introuvable"
        emptyMessage="La référence demandée n’existe pas ou n’est plus accessible."
        retry={resource.refresh}
      >
        {booking ? (
          <>
            <div className={styles.detailLayout}>
              <div className={styles.stack}>
                <section className={styles.panel}>
                  <header className={styles.panelHeader}>
                    <h2 className={styles.panelTitle}>Session</h2>
                  </header>
                  <div className={styles.panelBody}>
                    <dl className={styles.dataList}>
                      <Detail label="Salle" value={booking.room.name} />
                      <Detail
                        label="Horaire"
                        value={`${formatTime(booking.startsAt)}–${formatTime(booking.endsAt)}`}
                      />
                      <Detail
                        label="Date"
                        value={formatDate(booking.startsAt, {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      />
                      <Detail label="Joueurs" value={String(booking.partySize)} />
                      <Detail
                        label="Origine"
                        value={
                          booking.sourceChannel === "STAFF" ? "Créée par le staff" : "Site web"
                        }
                      />
                      <Detail label="Langue" value={booking.locale.toUpperCase()} />
                      <Detail
                        label="Créée le"
                        value={formatDate(booking.createdAt, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      />
                    </dl>
                  </div>
                </section>

                <section className={styles.panel}>
                  <header className={styles.panelHeader}>
                    <h2 className={styles.panelTitle}>Client</h2>
                  </header>
                  <div className={styles.panelBody}>
                    <dl className={styles.dataList}>
                      <Detail label="Nom" value={booking.customer.fullName} />
                      <Detail label="Téléphone" value={booking.customer.phone} />
                      <Detail label="E-mail" value={booking.customer.email} />
                      <Detail label="Demande client" value={booking.note || "Aucune"} />
                    </dl>
                    <div className={`${styles.rowActions} ${styles.sectionActions}`}>
                      <a
                        className={`${styles.button} ${styles.primary}`}
                        href={`tel:${booking.customer.phone}`}
                      >
                        <Phone aria-hidden="true" /> Appeler
                      </a>
                      <a className={styles.button} href={`mailto:${booking.customer.email}`}>
                        <Mail aria-hidden="true" /> Écrire
                      </a>
                    </div>
                  </div>
                </section>

                <section className={styles.panel}>
                  <header className={styles.panelHeader}>
                    <div>
                      <h2 className={styles.panelTitle}>Notes internes</h2>
                      <p className={styles.panelMeta}>
                        Visibles uniquement par le personnel autorisé.
                      </p>
                    </div>
                  </header>
                  <div className={styles.panelBody}>
                    {booking.notes.length ? (
                      <ol className={styles.noteList}>
                        {booking.notes.map((note) => (
                          <li key={note.id}>
                            <p>{note.body}</p>
                            <span>
                              {note.author.fullName} ·{" "}
                              {formatDate(note.createdAt, {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className={styles.help}>Aucune note interne.</p>
                    )}
                    {can("booking:write") ? (
                      <form className={styles.noteForm} onSubmit={addNote}>
                        <label className={styles.field} htmlFor="staff-note">
                          <span>Ajouter une note</span>
                          <textarea
                            className={styles.textarea}
                            id="staff-note"
                            name="body"
                            maxLength={2000}
                            required
                          />
                        </label>
                        <button className={styles.button} type="submit" disabled={pending}>
                          <MessageSquarePlus aria-hidden="true" /> Ajouter
                        </button>
                      </form>
                    ) : null}
                  </div>
                </section>

                <section className={styles.panel}>
                  <header className={styles.panelHeader}>
                    <h2 className={styles.panelTitle}>Historique</h2>
                  </header>
                  <ol className={styles.eventList}>
                    {booking.history.map((event) => (
                      <li key={event.id}>
                        <span className={styles.eventMark} aria-hidden="true" />
                        <div>
                          <strong>{bookingStatusLabel(event.toStatus)}</strong>
                          <p>
                            {event.actor?.fullName ??
                              (event.actorType === "CUSTOMER" ? "Client" : "Système")}{" "}
                            ·{" "}
                            {formatDate(event.createdAt, {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                          {event.reason ? <p>{event.reason}</p> : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              </div>

              <aside className={styles.detailAside}>
                <section className={styles.panel}>
                  <header className={styles.panelHeader}>
                    <h2 className={styles.panelTitle}>Paiement prévu</h2>
                  </header>
                  <div className={styles.panelBody}>
                    {booking.priceSnapshot ? (
                      <dl className={styles.dataList}>
                        <Detail
                          label="Par joueur"
                          value={formatMoney(
                            booking.priceSnapshot.unitPrice.amount,
                            booking.priceSnapshot.unitPrice.currency
                          )}
                        />
                        <Detail
                          label="Total"
                          value={formatMoney(
                            booking.priceSnapshot.totalPrice.amount,
                            booking.priceSnapshot.totalPrice.currency
                          )}
                        />
                      </dl>
                    ) : (
                      <p className={styles.help}>Tarif historique non disponible.</p>
                    )}
                  </div>
                </section>

                {can("booking:write") ? (
                  <section className={styles.panel}>
                    <header className={styles.panelHeader}>
                      <div>
                        <h2 className={styles.panelTitle}>Actions</h2>
                        <p className={styles.panelMeta}>
                          Seules les transitions autorisées par l’API sont proposées.
                        </p>
                      </div>
                    </header>
                    <div className={`${styles.panelBody} ${styles.actionStack}`}>
                      {booking.allowedTransitions.length ? (
                        booking.allowedTransitions.map((status) => (
                          <button
                            className={`${styles.button} ${status === primaryTransition ? styles.primary : ""} ${isDestructiveBookingTransition(status) ? styles.danger : ""}`}
                            type="button"
                            key={status}
                            onClick={() => {
                              setActionError(null);
                              setTargetStatus(status);
                            }}
                          >
                            {bookingActionLabel(status)}
                          </button>
                        ))
                      ) : (
                        <p className={styles.help}>Aucune transition disponible pour cet état.</p>
                      )}
                    </div>
                  </section>
                ) : null}

                <section className={styles.panel}>
                  <header className={styles.panelHeader}>
                    <h2 className={styles.panelTitle}>Notifications</h2>
                  </header>
                  <div className={styles.panelBody}>
                    {booking.notifications.length ? (
                      <ul className={styles.compactList}>
                        {booking.notifications.map((notification) => (
                          <li key={notification.id}>
                            <span>{notification.channel}</span>
                            <strong>{notification.status}</strong>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={styles.help}>Aucune notification enregistrée.</p>
                    )}
                  </div>
                </section>
              </aside>
            </div>

            {can("booking:write") && primaryTransition ? (
              <div className={styles.mobileActionBar}>
                <button
                  className={`${styles.button} ${styles.primary}`}
                  type="button"
                  onClick={() => setTargetStatus(primaryTransition)}
                >
                  {bookingActionLabel(primaryTransition)}
                </button>
                <a
                  className={styles.iconButton}
                  href={`tel:${booking.customer.phone}`}
                  aria-label="Appeler le client"
                >
                  <Phone aria-hidden="true" />
                </a>
              </div>
            ) : null}
          </>
        ) : null}
      </ResourceState>

      <ActionDialog
        key={targetStatus ?? "closed"}
        open={targetStatus !== null}
        title={targetStatus ? bookingActionLabel(targetStatus) : "Modifier l’état"}
        description={
          booking && targetStatus
            ? `${booking.reference} passera de « ${bookingStatusLabel(booking.status)} » à « ${bookingStatusLabel(targetStatus)} ».`
            : undefined
        }
        submitLabel={targetStatus ? bookingActionLabel(targetStatus) : "Confirmer"}
        danger={targetStatus ? isDestructiveBookingTransition(targetStatus) : false}
        pending={pending}
        error={actionError}
        onClose={() => setTargetStatus(null)}
        onSubmit={submitTransition}
      >
        <label className={styles.field} htmlFor="transition-reason">
          <span>Motif ou précision (facultatif)</span>
          <textarea
            className={styles.textarea}
            id="transition-reason"
            name="reason"
            maxLength={500}
          />
        </label>
      </ActionDialog>
    </div>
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
