"use client";

import {
  type BookingStatus,
  bookingStatuses,
  type Paginated,
  type RoomSummary,
  roomSummaryListSchema,
  type StaffBookingSummary,
  staffBookingListSchema,
} from "@venuepilot/contracts";
import { ArrowUpRight, Download, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import {
  formatDate,
  formatTime,
  operationalError,
  queryString,
  useStaffResource,
} from "@/features/dashboard/modules/resource";
import {
  ModuleHeader,
  Pagination,
  PermissionNote,
  ResourceState,
  styles,
} from "@/features/dashboard/modules/shared";
import { staffApi } from "@/services/staff-api";
import { bookingStatusLabel } from "./booking-presenter";
import { BookingMobileCard, BookingStatus as BookingStatusBadge } from "./booking-summary";

const PAGE_SIZE = 25;

interface ParsedFilters {
  page: number;
  query: string;
  dateFrom: string;
  dateTo: string;
  roomId: string;
  status: BookingStatus | "";
  sourceChannel: "WEB" | "STAFF" | "";
}

function parseFilters(searchParams: URLSearchParams): ParsedFilters {
  const requestedPage = Number(searchParams.get("page"));
  const status = searchParams.get("status");
  const source = searchParams.get("sourceChannel");
  return {
    page: Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
    query: searchParams.get("query") ?? "",
    dateFrom: searchParams.get("dateFrom") ?? "",
    dateTo: searchParams.get("dateTo") ?? "",
    roomId: searchParams.get("roomId") ?? "",
    status: bookingStatuses.includes(status as BookingStatus) ? (status as BookingStatus) : "",
    sourceChannel: source === "WEB" || source === "STAFF" ? source : "",
  };
}

export function BookingsPage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = parseFilters(searchParams);
  const permitted = can("booking:read");
  const path = permitted
    ? `/staff/bookings${queryString({ ...filters, pageSize: PAGE_SIZE })}`
    : null;
  const resource = useStaffResource<Paginated<StaffBookingSummary>>(path, staffBookingListSchema, {
    refreshOnFocus: true,
  });
  const rooms = useStaffResource<RoomSummary[]>(
    permitted ? "/public/rooms?locale=fr" : null,
    roomSummaryListSchema
  );
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  function updateFilters(next: Partial<ParsedFilters>) {
    router.replace(
      `/dashboard/bookings${queryString({ ...filters, ...next, pageSize: undefined })}`
    );
  }

  function submitFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    updateFilters({
      page: 1,
      query: String(form.get("query") ?? "").trim(),
      dateFrom: String(form.get("dateFrom") ?? ""),
      dateTo: String(form.get("dateTo") ?? ""),
      roomId: String(form.get("roomId") ?? ""),
      status: String(form.get("status") ?? "") as BookingStatus | "",
      sourceChannel: String(form.get("sourceChannel") ?? "") as "WEB" | "STAFF" | "",
    });
  }

  async function exportCsv() {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await staffApi.exportBookings(filters);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `reservations-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(operationalError(error));
    } finally {
      setExporting(false);
    }
  }

  if (!permitted) {
    return (
      <div className={styles.page}>
        <ModuleHeader title="Réservations" description="Recherche et suivi des demandes." />
        <PermissionNote>Votre compte ne permet pas de consulter les réservations.</PermissionNote>
      </div>
    );
  }

  const data = resource.data;

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Réservations"
        description="Retrouvez une demande par référence, client, téléphone ou e-mail."
        actions={
          <div className={styles.rowActions}>
            {can("booking:export") ? (
              <button
                className={styles.button}
                type="button"
                disabled={exporting}
                onClick={() => void exportCsv()}
              >
                <Download aria-hidden="true" /> {exporting ? "Export…" : "Exporter"}
              </button>
            ) : null}
            {can("booking:write") ? (
              <Link className={`${styles.button} ${styles.primary}`} href="/dashboard/bookings/new">
                <Plus aria-hidden="true" /> Nouvelle réservation
              </Link>
            ) : null}
          </div>
        }
      />

      {exportError ? (
        <div className={styles.error} role="alert">
          {exportError}
        </div>
      ) : null}

      <form className={styles.filters} key={searchParams.toString()} onSubmit={submitFilters}>
        <label className={styles.field} htmlFor="booking-query">
          <span>Recherche</span>
          <input
            className={styles.input}
            id="booking-query"
            name="query"
            type="search"
            defaultValue={filters.query}
            placeholder="Référence, nom, téléphone, e-mail"
          />
        </label>
        <label className={styles.field} htmlFor="booking-status">
          <span>État</span>
          <select
            className={styles.select}
            id="booking-status"
            name="status"
            defaultValue={filters.status}
          >
            <option value="">Tous</option>
            {bookingStatuses.map((status) => (
              <option value={status} key={status}>
                {bookingStatusLabel(status)}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field} htmlFor="booking-room">
          <span>Salle</span>
          <select
            className={styles.select}
            id="booking-room"
            name="roomId"
            defaultValue={filters.roomId}
            disabled={rooms.loading}
          >
            <option value="">Toutes</option>
            {(rooms.data ?? []).map((room) => (
              <option value={room.id} key={room.id}>
                {room.name}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field} htmlFor="booking-source">
          <span>Origine</span>
          <select
            className={styles.select}
            id="booking-source"
            name="sourceChannel"
            defaultValue={filters.sourceChannel}
          >
            <option value="">Toutes</option>
            <option value="WEB">Site web</option>
            <option value="STAFF">Staff</option>
          </select>
        </label>
        <label className={styles.field} htmlFor="booking-from">
          <span>Du</span>
          <input
            className={styles.input}
            id="booking-from"
            name="dateFrom"
            type="date"
            defaultValue={filters.dateFrom}
          />
        </label>
        <label className={styles.field} htmlFor="booking-to">
          <span>Au</span>
          <input
            className={styles.input}
            id="booking-to"
            name="dateTo"
            type="date"
            defaultValue={filters.dateTo}
          />
        </label>
        <div className={styles.rowActions}>
          <button className={`${styles.button} ${styles.primary}`} type="submit">
            <Search aria-hidden="true" /> Filtrer
          </button>
          {searchParams.toString() ? (
            <Link
              className={styles.iconButton}
              href="/dashboard/bookings"
              aria-label="Effacer les filtres"
            >
              <X aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </form>

      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={Boolean(data && data.items.length === 0)}
        emptyTitle="Aucune réservation trouvée"
        emptyMessage="Modifiez les filtres ou créez une réservation manuelle."
        retry={resource.refresh}
      >
        {data ? (
          <section className={styles.panel}>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Horaire</th>
                    <th>Client</th>
                    <th>Salle</th>
                    <th>Groupe</th>
                    <th>État</th>
                    <th>Origine</th>
                    <th>
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((booking) => (
                    <tr key={booking.id}>
                      <td>
                        <strong className={styles.numeric}>
                          {formatDate(booking.startsAt, { day: "2-digit", month: "2-digit" })} ·{" "}
                          {formatTime(booking.startsAt)}
                        </strong>
                        <br />
                        <span className={styles.help}>{booking.reference}</span>
                      </td>
                      <td>
                        {booking.customer.fullName}
                        <br />
                        <span className={styles.help}>{booking.customer.phone}</span>
                      </td>
                      <td>{booking.room.name}</td>
                      <td className={styles.numeric}>{booking.partySize}</td>
                      <td>
                        <BookingStatusBadge status={booking.status} />
                      </td>
                      <td>{booking.sourceChannel === "STAFF" ? "Staff" : "Site web"}</td>
                      <td>
                        <Link
                          className={styles.iconButton}
                          href={`/dashboard/bookings/${encodeURIComponent(booking.reference)}`}
                          aria-label={`Ouvrir ${booking.reference}`}
                        >
                          <ArrowUpRight aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.mobileList}>
              {data.items.map((booking) => (
                <BookingMobileCard booking={booking} key={booking.id} />
              ))}
            </div>
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onPage={(page) => updateFilters({ page })}
            />
          </section>
        ) : null}
      </ResourceState>
    </div>
  );
}
