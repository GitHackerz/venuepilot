"use client";

import {
  type Paginated,
  type StaffBookingSummary,
  type StaffCustomerDetail,
  type StaffCustomerSummary,
  staffCustomerDetailSchema,
  staffCustomerListSchema,
} from "@venuepilot/contracts";
import { ArrowLeft, Mail, Phone, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { ModuleAccessDenied } from "./module-access";
import ops from "./operations.module.css";
import {
  formatDate,
  formatTime,
  operationalError,
  queryString,
  staffMutation,
  useStaffResource,
} from "./resource";
import { ModuleBadge, ModuleHeader, Pagination, ResourceState, styles } from "./shared";

export function CustomersPage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("query") ?? "";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const canRead = can("customer:read");
  const resource = useStaffResource<Paginated<StaffCustomerSummary>>(
    canRead ? `/staff/customers${queryString({ query, page, pageSize: 25 })}` : null,
    staffCustomerListSchema
  );

  if (!canRead) return <ModuleAccessDenied title="Clients" />;
  const customers = resource.data?.items ?? [];

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    router.replace(
      `/dashboard/customers${queryString({ query: String(form.get("query") ?? "") })}`
    );
  }

  function goToPage(nextPage: number) {
    router.replace(`/dashboard/customers${queryString({ query, page: nextPage })}`);
  }

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Clients"
        description="Retrouvez rapidement un contact et son historique de réservation, sans construire un profil marketing."
      />
      <form className={`${ops.toolbar} ${ops.toolbarCompact}`} onSubmit={filter}>
        <label className={styles.field} htmlFor="customer-query">
          <span>Nom, téléphone ou e-mail</span>
          <input
            className={styles.input}
            id="customer-query"
            name="query"
            defaultValue={query}
            autoComplete="off"
          />
        </label>
        <span className={styles.help}>
          {resource.data?.total ?? 0} client{resource.data?.total === 1 ? "" : "s"}
        </span>
        <button className={`${styles.button} ${styles.primary}`} type="submit">
          <Search aria-hidden="true" />
          Rechercher
        </button>
      </form>
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={customers.length === 0}
        emptyTitle="Aucun client trouvé"
        emptyMessage="Essayez un autre nom, numéro ou e-mail."
        retry={resource.refresh}
      >
        <section className={styles.panel} aria-label="Résultats clients">
          <div className={`${styles.tableWrap} ${ops.desktopOnly}`}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Contact</th>
                  <th>Réservations</th>
                  <th>Dernière visite</th>
                  <th>À venir</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <Link className={ops.tableLink} href={`/dashboard/customers/${customer.id}`}>
                        {customer.fullName}
                      </Link>
                    </td>
                    <td>
                      <a href={`tel:${customer.phone}`}>{customer.phone}</a>
                      <br />
                      <span className={styles.help}>{customer.email}</span>
                    </td>
                    <td>{customer.bookingCount}</td>
                    <td>{customer.lastVisit ? formatDate(customer.lastVisit) : "—"}</td>
                    <td>
                      {customer.upcomingBooking
                        ? `${formatDate(customer.upcomingBooking.startsAt)} · ${formatTime(customer.upcomingBooking.startsAt)}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={ops.mobileOnly}>
            {customers.map((customer) => (
              <CustomerCard customer={customer} key={customer.id} />
            ))}
          </div>
          {resource.data ? (
            <Pagination
              page={resource.data.page}
              pageSize={resource.data.pageSize}
              total={resource.data.total}
              onPage={goToPage}
            />
          ) : null}
        </section>
      </ResourceState>
    </div>
  );
}

function CustomerCard({ customer }: { customer: StaffCustomerSummary }) {
  return (
    <article className={ops.listCard}>
      <div className={ops.cardHeading}>
        <div>
          <h2>{customer.fullName}</h2>
          <p>
            {customer.bookingCount} réservation{customer.bookingCount === 1 ? "" : "s"}
          </p>
        </div>
        {customer.upcomingBooking ? <ModuleBadge label="À venir" tone="success" /> : null}
      </div>
      <dl className={ops.dataList}>
        <div>
          <dt>Téléphone</dt>
          <dd>
            <a className={ops.plainLink} href={`tel:${customer.phone}`}>
              {customer.phone}
            </a>
          </dd>
        </div>
        <div>
          <dt>Dernière visite</dt>
          <dd>{customer.lastVisit ? formatDate(customer.lastVisit) : "Aucune"}</dd>
        </div>
      </dl>
      <Link className={styles.button} href={`/dashboard/customers/${customer.id}`}>
        Voir le dossier
      </Link>
    </article>
  );
}

export function CustomerDetailPage({ customerId }: { customerId: string }) {
  const { can } = useDashboardSession();
  const canRead = can("customer:read");
  const canWrite = can("customer:write");
  const resource = useStaffResource<StaffCustomerDetail>(
    canRead ? `/staff/customers/${encodeURIComponent(customerId)}` : null,
    staffCustomerDetailSchema
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  if (!canRead) return <ModuleAccessDenied title="Détail client" />;

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    const formElement = event.currentTarget;
    const body = String(new FormData(formElement).get("body") ?? "").trim();
    if (!body) return;
    setPending(true);
    setError(null);
    try {
      await staffMutation(`/staff/customers/${encodeURIComponent(customerId)}/notes`, "POST", {
        body,
      });
      formElement.reset();
      setAnnouncement("La note interne a été ajoutée.");
      resource.refresh();
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.page}>
      <Link className={ops.plainLink} href="/dashboard/customers">
        <ArrowLeft aria-hidden="true" /> Retour aux clients
      </Link>
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={!resource.data}
        emptyTitle="Client introuvable"
        emptyMessage="Ce dossier n’existe plus ou n’est pas disponible."
        retry={resource.refresh}
      >
        {resource.data ? (
          <>
            <ModuleHeader
              title={resource.data.fullName}
              description={`${resource.data.bookingCount} réservation${resource.data.bookingCount === 1 ? "" : "s"} associée${resource.data.bookingCount === 1 ? "" : "s"} à ce contact.`}
              actions={
                <div className={ops.contactActions}>
                  <a
                    className={`${styles.button} ${styles.primary}`}
                    href={`tel:${resource.data.phone}`}
                  >
                    <Phone aria-hidden="true" />
                    Appeler
                  </a>
                  <a className={styles.button} href={`mailto:${resource.data.email}`}>
                    <Mail aria-hidden="true" />
                    Écrire
                  </a>
                </div>
              }
            />
            {announcement ? (
              <p className={ops.noticeSuccess} role="status">
                {announcement}
              </p>
            ) : null}
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
            <div className={ops.split}>
              <div className={ops.sectionStack}>
                <section className={ops.detailCard}>
                  <h2 className={ops.sectionHeading}>Coordonnées</h2>
                  <dl className={ops.dataList}>
                    <div>
                      <dt>Téléphone</dt>
                      <dd>
                        <a className={ops.plainLink} href={`tel:${resource.data.phone}`}>
                          {resource.data.phone}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt>E-mail</dt>
                      <dd>
                        <a className={ops.plainLink} href={`mailto:${resource.data.email}`}>
                          {resource.data.email}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt>Première trace</dt>
                      <dd>{formatDate(resource.data.createdAt)}</dd>
                    </div>
                    <div>
                      <dt>Salles jouées</dt>
                      <dd>
                        {resource.data.roomsPlayed.length
                          ? resource.data.roomsPlayed.map((room) => room.name).join(", ")
                          : "Aucune"}
                      </dd>
                    </div>
                  </dl>
                </section>
                <section className={ops.detailCard}>
                  <h2 className={ops.sectionHeading}>Notes internes</h2>
                  {resource.data.notes.length ? (
                    <div className={ops.timeline}>
                      {resource.data.notes.map((note) => (
                        <article className={ops.timelineItem} key={note.id}>
                          <h3>{note.author.fullName}</h3>
                          <p>{note.body}</p>
                          <p>
                            {formatDate(note.createdAt, {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>Aucune note interne.</p>
                  )}
                  {canWrite ? (
                    <form className={ops.sectionStack} onSubmit={addNote}>
                      <label className={styles.field}>
                        <span>Ajouter une note</span>
                        <textarea
                          className={styles.textarea}
                          name="body"
                          maxLength={2000}
                          required
                        />
                      </label>
                      <button
                        className={`${styles.button} ${styles.primary}`}
                        type="submit"
                        disabled={pending}
                      >
                        {pending ? "Ajout…" : "Ajouter la note"}
                      </button>
                    </form>
                  ) : null}
                </section>
              </div>
              <div className={ops.sectionStack}>
                <BookingGroup
                  title="Réservations à venir"
                  bookings={resource.data.upcomingBookings}
                  empty="Aucune réservation à venir."
                />
                <BookingGroup
                  title="Historique"
                  bookings={resource.data.pastBookings}
                  empty="Aucune visite passée."
                />
              </div>
            </div>
          </>
        ) : null}
      </ResourceState>
    </div>
  );
}

function BookingGroup({
  title,
  bookings,
  empty,
}: {
  title: string;
  bookings: StaffBookingSummary[];
  empty: string;
}) {
  return (
    <section className={styles.panel}>
      <header className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>{title}</h2>
          <p className={styles.panelMeta}>
            {bookings.length} élément{bookings.length === 1 ? "" : "s"}
          </p>
        </div>
      </header>
      <div className={styles.panelBody}>
        {bookings.length ? (
          <div className={ops.notificationList}>
            {bookings.map((booking) => (
              <article className={ops.listCard} key={booking.id}>
                <div className={ops.cardHeading}>
                  <div>
                    <h2>{booking.room.name}</h2>
                    <p>
                      {formatDate(booking.startsAt)} · {formatTime(booking.startsAt)} ·{" "}
                      {booking.partySize} joueurs
                    </p>
                  </div>
                  <ModuleBadge label={booking.status} />
                </div>
                <Link className={ops.plainLink} href={`/dashboard/bookings/${booking.reference}`}>
                  Réf. {booking.reference}
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className={styles.help}>{empty}</p>
        )}
      </div>
    </section>
  );
}
