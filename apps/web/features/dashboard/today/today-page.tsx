"use client";

import { type StaffToday, type StaffTodaySession, staffTodaySchema } from "@venuepilot/contracts";
import { ArrowUpRight, CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BookingStatus as BookingStatusBadge } from "@/features/dashboard/bookings/booking-summary";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import {
  formatDate,
  formatTime,
  localBusinessDate,
  moveDate,
  useStaffResource,
} from "@/features/dashboard/modules/resource";
import {
  ModuleBadge,
  ModuleHeader,
  PermissionNote,
  ResourceState,
  styles,
} from "@/features/dashboard/modules/shared";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function attentionTone(
  severity: StaffToday["attention"][number]["severity"]
): "neutral" | "warning" | "danger" | "info" {
  if (severity === "DANGER") return "danger";
  if (severity === "WARNING") return "warning";
  return "info";
}

export function TodayPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { can, user } = useDashboardSession();
  const requestedDate = searchParams.get("date");
  const date =
    requestedDate && DATE_PATTERN.test(requestedDate) ? requestedDate : localBusinessDate();
  const permitted = can("dashboard:read");
  const resource = useStaffResource<StaffToday>(
    permitted ? `/staff/dashboard/today?date=${encodeURIComponent(date)}` : null,
    staffTodaySchema,
    { refreshOnFocus: true }
  );

  function navigate(nextDate: string) {
    router.replace(nextDate === localBusinessDate() ? "/dashboard" : `/dashboard?date=${nextDate}`);
  }

  if (!permitted) {
    return (
      <div className={styles.page}>
        <ModuleHeader title="Aujourd’hui" description="Vue opérationnelle de la journée." />
        <PermissionNote>
          Votre compte ne permet pas d’accéder au tableau opérationnel.
        </PermissionNote>
      </div>
    );
  }

  const data = resource.data;

  return (
    <div className={styles.page}>
      <ModuleHeader
        title={`Bonjour, ${user.fullName.split(" ")[0] ?? user.fullName}`}
        description="Ce qui se passe, ce qui demande votre attention et la prochaine arrivée."
        actions={
          can("booking:write") ? (
            <Link className={`${styles.button} ${styles.primary}`} href="/dashboard/bookings/new">
              <CalendarPlus aria-hidden="true" /> Nouvelle réservation
            </Link>
          ) : null
        }
      />

      <section className={styles.panel} aria-label="Date affichée">
        <div className={styles.panelBody}>
          <div className={styles.segmentedDate}>
            <button
              className={styles.iconButton}
              type="button"
              aria-label="Jour précédent"
              onClick={() => navigate(moveDate(date, -1))}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <p className={styles.dateLabel}>
              {formatDate(`${date}T12:00:00Z`, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <button
              className={styles.iconButton}
              type="button"
              aria-label="Jour suivant"
              onClick={() => navigate(moveDate(date, 1))}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={!data}
        emptyTitle="Aucune donnée disponible"
        emptyMessage="La journée ne peut pas encore être affichée."
        retry={resource.refresh}
      >
        {data ? (
          <>
            {data.attention.length ? (
              <section className={styles.panel}>
                <header className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>À traiter</h2>
                    <p className={styles.panelMeta}>
                      Priorités calculées à partir des données opérationnelles.
                    </p>
                  </div>
                  <ModuleBadge label={`${data.attention.length}`} tone="warning" />
                </header>
                <div className={styles.mobileListAlways}>
                  {data.attention.map((item) => (
                    <article className={styles.attentionRow} key={item.id}>
                      <ModuleBadge
                        label={
                          item.severity === "DANGER"
                            ? "Urgent"
                            : item.severity === "WARNING"
                              ? "Attention"
                              : "Information"
                        }
                        tone={attentionTone(item.severity)}
                      />
                      <p>{item.title}</p>
                      {item.entityType === "Booking" && item.entityId ? (
                        <Link
                          className={styles.cardLink}
                          href={`/dashboard/bookings/${encodeURIComponent(item.entityId)}`}
                        >
                          Ouvrir <ArrowUpRight aria-hidden="true" />
                        </Link>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            <NextBooking booking={data.nextBooking} canReadBooking={can("booking:read")} />

            <section className={styles.panel}>
              <header className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>Déroulé de la journée</h2>
                  <p className={styles.panelMeta}>
                    {data.timeline.length} réservation{data.timeline.length > 1 ? "s" : ""}
                  </p>
                </div>
              </header>
              {data.timeline.length ? (
                <ol className={styles.timeline}>
                  {data.timeline.map((booking) => (
                    <li className={styles.timelineItem} key={booking.id}>
                      <time className={styles.timelineTime} dateTime={booking.startsAt}>
                        {formatTime(booking.startsAt)}
                      </time>
                      <div className={styles.timelineContent}>
                        <div className={styles.cardTop}>
                          <div>
                            <p className={styles.cardTitle}>{booking.room.name}</p>
                            <p className={styles.cardMeta}>
                              {booking.partySize} joueur{booking.partySize > 1 ? "s" : ""}
                            </p>
                          </div>
                          <BookingStatusBadge status={booking.status} />
                        </div>
                        <div className={styles.rowActions}>
                          {can("booking:read") ? (
                            <Link
                              className={styles.cardLink}
                              href={`/dashboard/bookings/${encodeURIComponent(booking.reference)}`}
                            >
                              Détail <ArrowUpRight aria-hidden="true" />
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className={styles.empty}>
                  <strong>Aucune réservation ce jour</strong>
                  <span>Le planning reste disponible pour consulter les créneaux ouverts.</span>
                </div>
              )}
            </section>

            <section className={styles.statGrid} aria-label="Résumé de la journée">
              <TodayStat label="Réservations" value={data.summary.bookings} />
              <TodayStat label="Joueurs attendus" value={data.summary.players} />
              <TodayStat
                label="À confirmer"
                value={data.summary.pending}
                attention={data.summary.pending > 0}
              />
              <TodayStat label="Créneaux ouverts" value={data.summary.availableSlots} />
            </section>
          </>
        ) : null}
      </ResourceState>
    </div>
  );
}

function TodayStat({
  label,
  value,
  attention = false,
}: {
  label: string;
  value: number;
  attention?: boolean;
}) {
  return (
    <article className={`${styles.stat}${attention ? ` ${styles.statAttention}` : ""}`}>
      <span className={styles.statLabel}>{label}</span>
      <strong className={styles.statValue}>{new Intl.NumberFormat("fr-TN").format(value)}</strong>
    </article>
  );
}

function NextBooking({
  booking,
  canReadBooking,
}: {
  booking: StaffTodaySession | null;
  canReadBooking: boolean;
}) {
  return (
    <section className={`${styles.panel} ${styles.nextPanel}`}>
      <header className={styles.panelHeader}>
        <div>
          <p className={styles.eyebrow}>À venir</p>
          <h2 className={styles.panelTitle}>Prochaine réservation</h2>
        </div>
        {booking ? <BookingStatusBadge status={booking.status} /> : null}
      </header>
      {booking ? (
        <div className={styles.nextBody}>
          <time dateTime={booking.startsAt}>{formatTime(booking.startsAt)}</time>
          <div>
            <h3>{booking.room.name}</h3>
            <p>
              {booking.partySize} joueur{booking.partySize > 1 ? "s" : ""} · Réf.{" "}
              {booking.reference}
            </p>
          </div>
          <div className={styles.rowActions}>
            {canReadBooking ? (
              <Link
                className={`${styles.button} ${styles.primary}`}
                href={`/dashboard/bookings/${encodeURIComponent(booking.reference)}`}
              >
                Ouvrir la fiche
              </Link>
            ) : null}
          </div>
        </div>
      ) : (
        <div className={styles.empty}>
          <strong>Aucune arrivée à venir</strong>
          <span>Aucune réservation active n’est attendue pour le reste de cette journée.</span>
        </div>
      )}
    </section>
  );
}
