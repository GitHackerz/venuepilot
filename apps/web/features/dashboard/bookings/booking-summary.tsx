import type { StaffBookingSummary } from "@venuepilot/contracts";
import { ArrowUpRight, Phone } from "lucide-react";
import Link from "next/link";
import { formatDate, formatMoney, formatTime } from "@/features/dashboard/modules/resource";
import { ModuleBadge, styles } from "@/features/dashboard/modules/shared";
import { bookingStatusLabel, bookingStatusTone } from "./booking-presenter";

export function BookingStatus({ status }: Pick<StaffBookingSummary, "status">) {
  return <ModuleBadge label={bookingStatusLabel(status)} tone={bookingStatusTone(status)} />;
}

export function BookingMobileCard({ booking }: { booking: StaffBookingSummary }) {
  return (
    <article className={styles.mobileCard}>
      <div className={styles.cardTop}>
        <div>
          <p className={`${styles.cardTitle} ${styles.numeric}`}>
            {formatTime(booking.startsAt)} · {booking.room.name}
          </p>
          <p className={styles.cardMeta}>
            {booking.customer.fullName} · {booking.partySize} joueur
            {booking.partySize > 1 ? "s" : ""}
          </p>
        </div>
        <BookingStatus status={booking.status} />
      </div>
      <dl className={styles.dataList}>
        <div className={styles.dataItem}>
          <dt>Référence</dt>
          <dd>{booking.reference}</dd>
        </div>
        <div className={styles.dataItem}>
          <dt>Date</dt>
          <dd>{formatDate(`${booking.businessDate}T12:00:00Z`)}</dd>
        </div>
        <div className={styles.dataItem}>
          <dt>Total</dt>
          <dd>
            {booking.totalPrice
              ? formatMoney(booking.totalPrice.amount, booking.totalPrice.currency)
              : "Non disponible"}
          </dd>
        </div>
        <div className={styles.dataItem}>
          <dt>Origine</dt>
          <dd>{booking.sourceChannel === "STAFF" ? "Staff" : "Site web"}</dd>
        </div>
      </dl>
      <div className={styles.rowActions}>
        <a className={styles.button} href={`tel:${booking.customer.phone}`}>
          <Phone aria-hidden="true" /> Appeler
        </a>
        <Link
          className={`${styles.button} ${styles.primary}`}
          href={`/dashboard/bookings/${encodeURIComponent(booking.reference)}`}
        >
          Ouvrir <ArrowUpRight aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
