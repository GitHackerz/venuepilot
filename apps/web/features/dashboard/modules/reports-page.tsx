"use client";

import {
  type RoomSummary,
  roomSummaryListSchema,
  type StaffReport,
  staffReportSchema,
} from "@venuepilot/contracts";
import { Filter } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { ModuleAccessDenied } from "./module-access";
import ops from "./operations.module.css";
import {
  formatMoney,
  localBusinessDate,
  moveDate,
  queryString,
  useStaffResource,
} from "./resource";
import { ModuleHeader, ResourceState, styles } from "./shared";

const statusLabels: Record<string, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  DECLINED: "Refusée",
  ARCHIVED: "Archivée",
  CANCELLED: "Annulée",
  CHECKED_IN: "Arrivée",
  COMPLETED: "Terminée",
  NO_SHOW: "Absence",
};

export function ReportsPage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const today = localBusinessDate();
  const from = searchParams.get("from") ?? moveDate(today, -29);
  const to = searchParams.get("to") ?? today;
  const roomId = searchParams.get("roomId") ?? "";
  const canRead = can("reports:read");
  const resource = useStaffResource<StaffReport>(
    canRead ? `/staff/reports/operations${queryString({ from, to, roomId })}` : null,
    staffReportSchema
  );
  const rooms = useStaffResource<RoomSummary[]>(
    canRead ? "/public/rooms?locale=fr" : null,
    roomSummaryListSchema
  );

  if (!canRead) return <ModuleAccessDenied title="Rapports" />;

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    router.replace(
      `/dashboard/reports${queryString({ from: String(form.get("from") ?? ""), to: String(form.get("to") ?? ""), roomId: String(form.get("roomId") ?? "") })}`
    );
  }

  const report = resource.data;
  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Rapports"
        description="Mesurez le volume réel des opérations à partir des réservations et instantanés de prix enregistrés par le serveur."
      />
      <form className={`${ops.toolbar} ${ops.toolbarWide}`} onSubmit={applyFilters}>
        <label className={styles.field}>
          <span>Du</span>
          <input
            className={styles.input}
            type="date"
            name="from"
            defaultValue={from}
            max={to}
            required
          />
        </label>
        <label className={styles.field}>
          <span>Au</span>
          <input
            className={styles.input}
            type="date"
            name="to"
            defaultValue={to}
            min={from}
            max={today}
            required
          />
        </label>
        <label className={styles.field}>
          <span>Salle</span>
          <select className={styles.select} name="roomId" defaultValue={roomId}>
            <option value="">Toutes les salles</option>
            {rooms.data?.map((room) => (
              <option value={room.id} key={room.id}>
                {room.name}
              </option>
            ))}
          </select>
        </label>
        <button className={`${styles.button} ${styles.primary}`} type="submit">
          <Filter aria-hidden="true" />
          Appliquer
        </button>
      </form>
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={!report}
        emptyTitle="Rapport indisponible"
        emptyMessage="Aucune agrégation n’a été retournée pour cette période."
        retry={resource.refresh}
      >
        {report ? (
          <>
            <div className={ops.metricStrip}>
              <div className={ops.metric}>
                <span>Réservations</span>
                <strong>{report.summary.bookings}</strong>
              </div>
              <div className={ops.metric}>
                <span>Joueurs</span>
                <strong>{report.summary.players}</strong>
              </div>
              <div className={ops.metric}>
                <span>Occupation</span>
                <strong>
                  {report.summary.occupancyRate === null
                    ? "Indisponible"
                    : `${new Intl.NumberFormat("fr-TN", { maximumFractionDigits: 1 }).format(report.summary.occupancyRate)} %`}
                </strong>
                <span>
                  {report.summary.occupiedSlots}/{report.summary.scheduledSlots} créneaux
                </span>
              </div>
              <div className={ops.metric}>
                <span>Montant réservé</span>
                <strong>
                  {formatMoney(
                    report.summary.grossBookedAmount.amount,
                    report.summary.grossBookedAmount.currency
                  )}
                </strong>
              </div>
            </div>
            {report.summary.snapshotsMissing > 0 ? (
              <p className={styles.notice}>
                Le montant exclut {report.summary.snapshotsMissing} réservation
                {report.summary.snapshotsMissing === 1 ? "" : "s"} sans instantané de prix. Aucun
                montant n’a été estimé.
              </p>
            ) : null}
            <div className={ops.chartGrid}>
              <ReportBreakdown
                title="Réservations par état"
                rows={report.byStatus.map((entry) => ({
                  key: entry.status,
                  label: statusLabels[entry.status] ?? entry.status,
                  value: entry.bookings,
                }))}
                empty="Aucune réservation sur la période."
              />
              <ReportBreakdown
                title="Demandes Team Building"
                rows={report.teamBuilding.map((entry) => ({
                  key: entry.status,
                  label: entry.status,
                  value: entry.leads,
                }))}
                empty="Aucune demande sur la période."
              />
            </div>
            <ReportBreakdown
              title="Demande par jour"
              rows={report.byDay.map((entry) => ({
                key: entry.date,
                label: new Intl.DateTimeFormat("fr-TN", {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                }).format(new Date(`${entry.date}T12:00:00Z`)),
                value: entry.bookings,
              }))}
              empty="Aucune demande sur la période."
            />
            <section className={styles.panel}>
              <header className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>Performance par salle</h2>
                  <p className={styles.panelMeta}>
                    Volumes et montants issus des réservations de la période.
                  </p>
                </div>
              </header>
              <div className={styles.panelBody}>
                {report.byRoom.length ? (
                  <div className={ops.sectionStack}>
                    {report.byRoom.map((entry) => (
                      <article className={ops.detailCard} key={entry.room.id}>
                        <div className={ops.cardHeading}>
                          <div>
                            <h2>{entry.room.name}</h2>
                            <p>
                              {entry.bookings} réservation{entry.bookings === 1 ? "" : "s"} ·{" "}
                              {entry.players} joueurs
                            </p>
                          </div>
                          <strong>
                            {formatMoney(
                              entry.grossBookedAmount.amount,
                              entry.grossBookedAmount.currency
                            )}
                          </strong>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className={styles.help}>Aucune activité par salle.</p>
                )}
              </div>
            </section>
          </>
        ) : null}
      </ResourceState>
    </div>
  );
}

function ReportBreakdown({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: Array<{ key: string; label: string; value: number }>;
  empty: string;
}) {
  const maximum = Math.max(0, ...rows.map((row) => row.value));
  return (
    <section className={styles.panel}>
      <header className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>{title}</h2>
      </header>
      <div className={styles.panelBody}>
        {rows.length ? (
          <div className={ops.barList}>
            {rows.map((row) => (
              <div className={ops.barRow} key={row.key}>
                <span>{row.label}</span>
                <span className={ops.barTrack} aria-hidden="true">
                  <span
                    className={ops.barFill}
                    style={{ width: `${maximum ? Math.max(3, (row.value / maximum) * 100) : 0}%` }}
                  />
                </span>
                <strong>{row.value}</strong>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.help}>{empty}</p>
        )}
      </div>
    </section>
  );
}
