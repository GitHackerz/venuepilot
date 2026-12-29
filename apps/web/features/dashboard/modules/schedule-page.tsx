"use client";

import { type StaffScheduleResponse, staffScheduleResponseSchema } from "@venuepilot/contracts";
import { CalendarPlus, ChevronLeft, ChevronRight, Pencil, Power, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { z } from "zod";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { ModuleAccessDenied } from "./module-access";
import {
  formatDate,
  formatTime,
  localBusinessDate,
  moveDate,
  operationalError,
  queryString,
  staffMutation,
  useStaffResource,
} from "./resource";
import { ActionDialog, ModuleBadge, ModuleHeader, ResourceState, styles } from "./shared";

type ScheduleRoom = StaffScheduleResponse["rooms"][number]["room"];
type ScheduleSlot = StaffScheduleResponse["rooms"][number]["slots"][number];

const scheduleImpactSchema = z.object({
  date: z.string(),
  roomId: z.string().nullable(),
  slots: z.number().int().nonnegative(),
  mutableSlots: z.number().int().nonnegative(),
  protectedByHistory: z.number().int().nonnegative(),
  open: z.number().int().nonnegative(),
  unavailable: z.number().int().nonnegative(),
});
type ScheduleImpact = z.infer<typeof scheduleImpactSchema>;

type ScheduleAction =
  | { kind: "generate" }
  | { kind: "edit"; room: ScheduleRoom; slot: ScheduleSlot }
  | { kind: "toggle"; room: ScheduleRoom; slot: ScheduleSlot }
  | { kind: "delete"; room: ScheduleRoom; slot: ScheduleSlot }
  | { kind: "day"; room: ScheduleRoom };

const statusLabels: Record<ScheduleSlot["status"], string> = {
  OPEN: "Ouvert",
  RESERVED: "Réservé",
  BLOCKED: "Bloqué",
  UNAVAILABLE: "Indisponible",
};

function slotTone(status: ScheduleSlot["status"]): "success" | "warning" | "danger" | "neutral" {
  if (status === "OPEN") return "success";
  if (status === "RESERVED") return "warning";
  if (status === "BLOCKED") return "danger";
  return "neutral";
}

export function SchedulePage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const date = searchParams.get("date") ?? localBusinessDate();
  const roomId = searchParams.get("roomId") ?? "";
  const path = `/staff/schedule${queryString({ date, roomId })}`;
  const canRead = can("schedule:read");
  const resource = useStaffResource<StaffScheduleResponse>(
    canRead ? path : null,
    staffScheduleResponseSchema
  );
  const [action, setAction] = useState<ScheduleAction | null>(null);
  const [pending, setPending] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const canWrite = can("schedule:write");
  const impact = useStaffResource<ScheduleImpact>(
    canRead && action?.kind === "day"
      ? `/staff/schedule/impact${queryString({ date, roomId: action.room.id })}`
      : null,
    scheduleImpactSchema
  );

  const rooms = resource.data?.rooms ?? [];
  const slotCount = useMemo(() => rooms.reduce((sum, room) => sum + room.slots.length, 0), [rooms]);

  if (!canRead) return <ModuleAccessDenied title="Planning" />;

  function navigate(nextDate: string, nextRoom = roomId) {
    router.replace(`/dashboard/schedule${queryString({ date: nextDate, roomId: nextRoom })}`);
  }

  function open(next: ScheduleAction) {
    setMutationError(null);
    setAction(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || !canWrite) return;
    if (action.kind === "day" && (!impact.data || impact.error)) {
      setMutationError("La portée de cette opération n’a pas encore été confirmée par le serveur.");
      return;
    }
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMutationError(null);
    try {
      if (action.kind === "generate") {
        const selectedRoom = String(form.get("roomId") ?? "");
        await staffMutation("/staff/schedule/slots/generate", "POST", {
          roomId: selectedRoom,
          from: String(form.get("from") ?? date),
          to: String(form.get("to") ?? date),
          startTime: String(form.get("startTime") ?? ""),
          endTime: String(form.get("endTime") ?? ""),
        });
        setAnnouncement("Les créneaux ont été générés. Les doublons existants ont été conservés.");
      } else if (action.kind === "edit") {
        await staffMutation(`/staff/schedule/slots/${action.slot.id}/time`, "PATCH", {
          date: String(form.get("date") ?? date),
          startTime: String(form.get("startTime") ?? ""),
          endTime: String(form.get("endTime") ?? ""),
        });
        setAnnouncement("Le créneau a été modifié.");
      } else if (action.kind === "toggle") {
        const available = action.slot.status !== "OPEN";
        await staffMutation(`/staff/schedule/slots/${action.slot.id}/availability`, "PATCH", {
          available,
        });
        setAnnouncement(
          available ? "Le créneau est de nouveau ouvert." : "Le créneau est indisponible."
        );
      } else if (action.kind === "delete") {
        await staffMutation(`/staff/schedule/slots/${action.slot.id}`, "DELETE");
        setAnnouncement("Le créneau sans historique a été supprimé.");
      } else {
        const operation = String(form.get("operation") ?? "disable");
        if (operation === "clear") {
          await staffMutation(`/staff/schedule/rooms/${action.room.id}/day`, "DELETE", { date });
          setAnnouncement("Les créneaux sans historique ont été retirés pour cette journée.");
        } else {
          await staffMutation(`/staff/schedule/rooms/${action.room.id}/day/availability`, "PATCH", {
            date,
            available: operation === "enable",
          });
          setAnnouncement(
            operation === "enable"
              ? "Les créneaux disponibles de cette journée sont ouverts."
              : "Les créneaux ouverts de cette journée sont indisponibles."
          );
        }
      }
      setAction(null);
      resource.refresh();
    } catch (caught) {
      setMutationError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Planning"
        description="Pilotez les créneaux selon l’heure locale de Tunis. Les réservations et blocages existants restent protégés par l’API."
        actions={
          canWrite ? (
            <button
              className={`${styles.button} ${styles.primary}`}
              type="button"
              onClick={() => open({ kind: "generate" })}
            >
              <CalendarPlus aria-hidden="true" />
              Générer des créneaux
            </button>
          ) : null
        }
      />

      <div className={styles.panel}>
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
          <div className={styles.inlineGroup} style={{ marginTop: "0.8rem" }}>
            <label className={styles.field} htmlFor="schedule-room">
              <span>Salle</span>
              <select
                className={styles.select}
                id="schedule-room"
                value={roomId}
                onChange={(event) => navigate(date, event.target.value)}
              >
                <option value="">Toutes les salles</option>
                {rooms.map(({ room }) => (
                  <option value={room.id} key={room.id}>
                    {room.name}
                  </option>
                ))}
              </select>
            </label>
            <span className={styles.help}>
              {slotCount} créneau{slotCount > 1 ? "x" : ""} affiché{slotCount > 1 ? "s" : ""}
            </span>
          </div>
        </div>
      </div>

      {announcement ? (
        <div className={styles.notice} role="status" aria-live="polite">
          {announcement}
        </div>
      ) : null}

      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={rooms.length === 0 || slotCount === 0}
        emptyTitle="Aucun créneau pour cette journée"
        emptyMessage={
          canWrite
            ? "Générez les horaires de la salle concernée pour ouvrir le planning."
            : "Aucun horaire n’est publié pour cette date."
        }
        retry={resource.refresh}
      >
        <div className={styles.stack} style={{ gap: "0.8rem" }}>
          {rooms
            .filter((entry) => entry.slots.length > 0)
            .map(({ room, slots }) => (
              <section className={styles.panel} key={room.id}>
                <header className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>{room.name}</h2>
                    <p className={styles.panelMeta}>
                      {slots.length} créneau{slots.length > 1 ? "x" : ""}
                    </p>
                  </div>
                  {canWrite ? (
                    <button
                      className={styles.button}
                      type="button"
                      onClick={() => open({ kind: "day", room })}
                    >
                      Gérer la journée
                    </button>
                  ) : null}
                </header>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Horaire</th>
                        <th>État</th>
                        <th>Réservation</th>
                        <th>
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {slots.map((slot) => (
                        <SlotRow
                          key={slot.id}
                          room={room}
                          slot={slot}
                          canWrite={canWrite}
                          onAction={open}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={styles.mobileList}>
                  {slots.map((slot) => (
                    <SlotCard
                      key={slot.id}
                      room={room}
                      slot={slot}
                      canWrite={canWrite}
                      onAction={open}
                    />
                  ))}
                </div>
              </section>
            ))}
        </div>
      </ResourceState>

      <ActionDialog
        open={action !== null}
        title={dialogTitle(action)}
        description={dialogDescription(action, date)}
        submitLabel={dialogSubmitLabel(action)}
        danger={action?.kind === "delete" || action?.kind === "day"}
        pending={pending || (action?.kind === "day" && impact.loading)}
        error={mutationError}
        onClose={() => setAction(null)}
        onSubmit={submit}
      >
        {action?.kind === "generate" ? (
          <GenerateFields rooms={rooms.map((entry) => entry.room)} date={date} roomId={roomId} />
        ) : null}
        {action?.kind === "edit" ? <EditFields slot={action.slot} date={date} /> : null}
        {action?.kind === "day" ? (
          <DayFields
            room={action.room}
            slots={rooms.find((entry) => entry.room.id === action.room.id)?.slots ?? []}
            impact={impact.data}
            impactError={impact.error}
          />
        ) : null}
        {action?.kind === "delete" ? (
          <p className={styles.notice}>
            La suppression est refusée par le serveur dès qu’un historique de réservation existe.
          </p>
        ) : null}
      </ActionDialog>
    </div>
  );
}

function SlotRow({
  room,
  slot,
  canWrite,
  onAction,
}: {
  room: ScheduleRoom;
  slot: ScheduleSlot;
  canWrite: boolean;
  onAction: (action: ScheduleAction) => void;
}) {
  const editable = slot.status === "OPEN" || slot.status === "UNAVAILABLE";
  return (
    <tr>
      <td className={styles.numeric}>
        {formatTime(slot.startsAt)}–{formatTime(slot.endsAt)}
        {slot.blockReason ? <span className={styles.help}>{slot.blockReason}</span> : null}
      </td>
      <td>
        <ModuleBadge label={statusLabels[slot.status]} tone={slotTone(slot.status)} />
      </td>
      <td>
        {slot.bookingReference ? (
          <Link className={styles.link} href={`/dashboard/bookings/${slot.bookingReference}`}>
            {slot.bookingReference}
          </Link>
        ) : (
          "—"
        )}
      </td>
      <td>
        <SlotActions room={room} slot={slot} canWrite={canWrite && editable} onAction={onAction} />
      </td>
    </tr>
  );
}

function SlotCard({
  room,
  slot,
  canWrite,
  onAction,
}: {
  room: ScheduleRoom;
  slot: ScheduleSlot;
  canWrite: boolean;
  onAction: (action: ScheduleAction) => void;
}) {
  const editable = slot.status === "OPEN" || slot.status === "UNAVAILABLE";
  return (
    <article className={styles.mobileCard}>
      <div className={styles.cardTop}>
        <div>
          <p className={`${styles.cardTitle} ${styles.numeric}`}>
            {formatTime(slot.startsAt)}–{formatTime(slot.endsAt)}
          </p>
          {slot.bookingReference ? (
            <Link className={styles.cardLink} href={`/dashboard/bookings/${slot.bookingReference}`}>
              Réf. {slot.bookingReference}
            </Link>
          ) : null}
          {slot.blockReason ? <p className={styles.cardMeta}>{slot.blockReason}</p> : null}
        </div>
        <ModuleBadge label={statusLabels[slot.status]} tone={slotTone(slot.status)} />
      </div>
      <SlotActions room={room} slot={slot} canWrite={canWrite && editable} onAction={onAction} />
    </article>
  );
}

function SlotActions({
  room,
  slot,
  canWrite,
  onAction,
}: {
  room: ScheduleRoom;
  slot: ScheduleSlot;
  canWrite: boolean;
  onAction: (action: ScheduleAction) => void;
}) {
  if (!canWrite) return <span className={styles.help}>Lecture seule</span>;
  return (
    <div className={styles.rowActions}>
      <button
        className={styles.iconButton}
        type="button"
        aria-label={`Modifier le créneau de ${formatTime(slot.startsAt)}`}
        onClick={() => onAction({ kind: "edit", room, slot })}
      >
        <Pencil aria-hidden="true" />
      </button>
      <button
        className={styles.iconButton}
        type="button"
        aria-label={
          slot.status === "OPEN" ? "Rendre ce créneau indisponible" : "Rouvrir ce créneau"
        }
        onClick={() => onAction({ kind: "toggle", room, slot })}
      >
        <Power aria-hidden="true" />
      </button>
      <button
        className={`${styles.iconButton} ${styles.danger}`}
        type="button"
        aria-label="Supprimer ce créneau"
        onClick={() => onAction({ kind: "delete", room, slot })}
      >
        <Trash2 aria-hidden="true" />
      </button>
    </div>
  );
}

function GenerateFields({
  rooms,
  date,
  roomId,
}: {
  rooms: ScheduleRoom[];
  date: string;
  roomId: string;
}) {
  return (
    <div className={styles.formGrid}>
      <label className={`${styles.field} ${styles.full}`} htmlFor="generate-room">
        <span>Salle</span>
        <select
          className={styles.select}
          id="generate-room"
          name="roomId"
          defaultValue={roomId || rooms[0]?.id}
          required
        >
          {rooms.map((room) => (
            <option value={room.id} key={room.id}>
              {room.name}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field} htmlFor="generate-from">
        <span>Du</span>
        <input
          className={styles.input}
          id="generate-from"
          name="from"
          type="date"
          defaultValue={date}
          required
        />
      </label>
      <label className={styles.field} htmlFor="generate-to">
        <span>Au</span>
        <input
          className={styles.input}
          id="generate-to"
          name="to"
          type="date"
          defaultValue={date}
          required
        />
      </label>
      <label className={styles.field} htmlFor="generate-start">
        <span>Début</span>
        <input className={styles.input} id="generate-start" name="startTime" type="time" required />
      </label>
      <label className={styles.field} htmlFor="generate-end">
        <span>Fin</span>
        <input className={styles.input} id="generate-end" name="endTime" type="time" required />
      </label>
      <p className={`${styles.notice} ${styles.full}`}>
        Le serveur applique les règles de planning approuvées et ignore les doublons existants.
      </p>
    </div>
  );
}

function EditFields({ slot, date }: { slot: ScheduleSlot; date: string }) {
  const localStart = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Tunis",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(slot.startsAt));
  const localEnd = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Tunis",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(slot.endsAt));
  return (
    <div className={styles.formGrid}>
      <label className={`${styles.field} ${styles.full}`} htmlFor="slot-date">
        <span>Date</span>
        <input
          className={styles.input}
          id="slot-date"
          name="date"
          type="date"
          defaultValue={date}
          required
        />
      </label>
      <label className={styles.field} htmlFor="slot-start">
        <span>Début</span>
        <input
          className={styles.input}
          id="slot-start"
          name="startTime"
          type="time"
          defaultValue={localStart}
          required
        />
      </label>
      <label className={styles.field} htmlFor="slot-end">
        <span>Fin</span>
        <input
          className={styles.input}
          id="slot-end"
          name="endTime"
          type="time"
          defaultValue={localEnd}
          required
        />
      </label>
      <p className={`${styles.notice} ${styles.full}`}>
        Seuls les créneaux sans réservation ni historique peuvent changer d’horaire.
      </p>
    </div>
  );
}

function DayFields({
  room,
  slots,
  impact,
  impactError,
}: {
  room: ScheduleRoom;
  slots: ScheduleSlot[];
  impact: ScheduleImpact | null;
  impactError: string | null;
}) {
  const editable = slots.filter(
    (slot) => slot.status === "OPEN" || slot.status === "UNAVAILABLE"
  ).length;
  const mutable = impact?.mutableSlots ?? editable;
  return (
    <div className={styles.stack} style={{ gap: "0.8rem" }}>
      {impactError ? (
        <p className={styles.error}>
          La portée serveur n’a pas pu être vérifiée. Fermez puis réessayez avant toute opération
          groupée.
        </p>
      ) : (
        <p className={styles.notice}>
          Portée confirmée&nbsp;: {mutable} créneau{mutable > 1 ? "x" : ""} sans historique sur{" "}
          {impact?.slots ?? slots.length} pour {room.name}.{" "}
          {impact?.protectedByHistory ?? slots.length - editable} créneau
          {(impact?.protectedByHistory ?? slots.length - editable) > 1
            ? "x sont protégés"
            : " est protégé"}{" "}
          par l’historique.
        </p>
      )}
      <label className={styles.field} htmlFor="day-operation">
        <span>Opération</span>
        <select
          className={styles.select}
          id="day-operation"
          name="operation"
          defaultValue="disable"
          disabled={Boolean(impactError)}
        >
          <option value="disable">
            Rendre {impact?.open ?? editable} créneau{(impact?.open ?? editable) > 1 ? "x" : ""}{" "}
            ouvert{(impact?.open ?? editable) > 1 ? "s" : ""} indisponible
            {(impact?.open ?? editable) > 1 ? "s" : ""}
          </option>
          <option value="enable">
            Rouvrir {impact?.unavailable ?? 0} créneau{(impact?.unavailable ?? 0) > 1 ? "x" : ""}{" "}
            indisponible{(impact?.unavailable ?? 0) > 1 ? "s" : ""}
          </option>
          <option value="clear">
            Supprimer {mutable} créneau{mutable > 1 ? "x" : ""} sans historique
          </option>
        </select>
      </label>
    </div>
  );
}

function dialogTitle(action: ScheduleAction | null): string {
  if (!action) return "Action planning";
  if (action.kind === "generate") return "Générer des créneaux";
  if (action.kind === "edit") return "Modifier le créneau";
  if (action.kind === "toggle")
    return action.slot.status === "OPEN" ? "Rendre le créneau indisponible" : "Rouvrir le créneau";
  if (action.kind === "delete") return "Supprimer le créneau";
  return `Gérer la journée · ${action.room.name}`;
}

function dialogDescription(action: ScheduleAction | null, date: string): string | undefined {
  if (!action) return undefined;
  if (action.kind === "generate")
    return "Les horaires sont interprétés dans le fuseau Africa/Tunis.";
  if (action.kind === "day") return `Opération groupée pour le ${formatDate(`${date}T12:00:00Z`)}.`;
  if ("slot" in action)
    return `${action.room.name} · ${formatTime(action.slot.startsAt)}–${formatTime(action.slot.endsAt)}`;
  return undefined;
}

function dialogSubmitLabel(action: ScheduleAction | null): string {
  if (!action) return "Confirmer";
  if (action.kind === "generate") return "Générer";
  if (action.kind === "edit") return "Enregistrer l’horaire";
  if (action.kind === "toggle")
    return action.slot.status === "OPEN" ? "Rendre indisponible" : "Rouvrir";
  if (action.kind === "delete") return "Supprimer le créneau";
  return "Confirmer l’opération";
}
