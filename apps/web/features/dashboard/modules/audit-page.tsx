"use client";

import {
  type Paginated,
  type StaffAccessUser,
  type StaffAuditEvent,
  staffAccessUserListSchema,
  staffAuditEventListSchema,
} from "@venuepilot/contracts";
import { Filter } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { ModuleAccessDenied } from "./module-access";
import ops from "./operations.module.css";
import { formatDate, queryString, useStaffResource } from "./resource";
import { ModuleHeader, Pagination, ResourceState, styles } from "./shared";

export function AuditPage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";
  const actorId = searchParams.get("actorId") ?? "";
  const action = searchParams.get("action") ?? "";
  const targetType = searchParams.get("targetType") ?? "";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const canRead = can("audit:read");
  const resource = useStaffResource<Paginated<StaffAuditEvent>>(
    canRead
      ? `/staff/audit${queryString({ dateFrom, dateTo, actorId, action, targetType, page, pageSize: 30 })}`
      : null,
    staffAuditEventListSchema
  );
  const staff = useStaffResource<Paginated<StaffAccessUser>>(
    canRead && can("staff:read") ? "/staff/users?page=1&pageSize=100" : null,
    staffAccessUserListSchema
  );
  if (!canRead) return <ModuleAccessDenied title="Journal d’audit" />;
  const events = resource.data?.items ?? [];

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    router.replace(
      `/dashboard/audit${queryString({ dateFrom: String(form.get("dateFrom") ?? ""), dateTo: String(form.get("dateTo") ?? ""), actorId: String(form.get("actorId") ?? ""), action: String(form.get("action") ?? ""), targetType: String(form.get("targetType") ?? "") })}`
    );
  }

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Journal d’audit"
        description="Consultez les changements sensibles sans exposer les charges techniques par défaut."
      />
      <form className={ops.toolbar} onSubmit={filter}>
        <label className={styles.field}>
          <span>Du</span>
          <input className={styles.input} name="dateFrom" type="date" defaultValue={dateFrom} />
        </label>
        <label className={styles.field}>
          <span>Au</span>
          <input className={styles.input} name="dateTo" type="date" defaultValue={dateTo} />
        </label>
        {can("staff:read") ? (
          <label className={styles.field}>
            <span>Acteur</span>
            <select className={styles.select} name="actorId" defaultValue={actorId}>
              <option value="">Tous</option>
              {staff.data?.items.map((person) => (
                <option value={person.id} key={person.id}>
                  {person.fullName}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <input type="hidden" name="actorId" value={actorId} />
        )}
        <label className={styles.field}>
          <span>Action</span>
          <input
            className={styles.input}
            name="action"
            defaultValue={action}
            autoComplete="off"
            spellCheck={false}
            placeholder="Ex. booking.status…"
          />
        </label>
        <label className={styles.field}>
          <span>Type de ressource</span>
          <input
            className={styles.input}
            name="targetType"
            defaultValue={targetType}
            autoComplete="off"
            spellCheck={false}
            placeholder="Ex. Booking…"
          />
        </label>
        <button className={`${styles.button} ${styles.primary}`} type="submit">
          <Filter aria-hidden="true" />
          Filtrer
        </button>
      </form>
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={events.length === 0}
        emptyTitle="Aucun événement"
        emptyMessage="Aucun changement ne correspond aux filtres sélectionnés."
        retry={resource.refresh}
      >
        <section className={styles.panel} aria-label="Événements d’audit">
          <div className={`${styles.tableWrap} ${ops.desktopOnly}`}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Acteur</th>
                  <th>Action</th>
                  <th>Ressource</th>
                  <th>Détails</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>
                      {formatDate(event.createdAt, {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td>{event.actor?.fullName ?? event.actorType}</td>
                    <td>
                      <span className={ops.mono}>{event.action}</span>
                    </td>
                    <td>
                      {event.targetType}
                      {event.targetId ? (
                        <>
                          <br />
                          <span className={styles.help}>{event.targetId}</span>
                        </>
                      ) : null}
                    </td>
                    <td>
                      <AuditDetails event={event} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={ops.mobileOnly}>
            {events.map((event) => (
              <article className={ops.listCard} key={event.id}>
                <div className={ops.cardHeading}>
                  <div>
                    <h2>{event.action}</h2>
                    <p>
                      {event.actor?.fullName ?? event.actorType} ·{" "}
                      {formatDate(event.createdAt, {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
                <p className={styles.help}>
                  {event.targetType}
                  {event.targetId ? ` · ${event.targetId}` : ""}
                </p>
                <AuditDetails event={event} />
              </article>
            ))}
          </div>
          {resource.data ? (
            <Pagination
              page={resource.data.page}
              pageSize={resource.data.pageSize}
              total={resource.data.total}
              onPage={(nextPage) =>
                router.replace(
                  `/dashboard/audit${queryString({ dateFrom, dateTo, actorId, action, targetType, page: nextPage })}`
                )
              }
            />
          ) : null}
        </section>
      </ResourceState>
    </div>
  );
}

function AuditDetails({ event }: { event: StaffAuditEvent }) {
  const hasDetails = Object.keys(event.changeSummary).length > 0 || Boolean(event.requestId);
  if (!hasDetails) return <span className={styles.help}>Aucun détail</span>;
  return (
    <details className={ops.details}>
      <summary>Afficher</summary>
      <pre>
        {JSON.stringify({ changes: event.changeSummary, requestId: event.requestId }, null, 2)}
      </pre>
    </details>
  );
}
