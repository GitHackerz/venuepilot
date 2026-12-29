"use client";

import {
  type Paginated,
  type StaffNotification,
  type StaffNotificationPreference,
  staffNotificationListSchema,
  staffNotificationPreferenceListSchema,
} from "@venuepilot/contracts";
import { CheckCheck, ExternalLink, Settings2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { ModuleAccessDenied } from "./module-access";
import { safeNotificationActionPath } from "./operations";
import ops from "./operations.module.css";
import {
  formatDate,
  operationalError,
  queryString,
  staffMutation,
  useStaffResource,
} from "./resource";
import {
  ActionDialog,
  ModuleBadge,
  ModuleHeader,
  Pagination,
  ResourceState,
  styles,
} from "./shared";

const typeLabels: Record<StaffNotification["type"], string> = {
  NEW_BOOKING: "Nouvelle réservation",
  BOOKING_STATUS: "Réservation",
  SESSION_REMINDER: "Session",
  ROOM_ALERT: "Salle",
  TEAM_BUILDING_LEAD: "Team Building",
  INTEGRATION_FAILURE: "Intégration",
};

export function NotificationsPage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const unread = searchParams.get("unread") === "true";
  const type = searchParams.get("type") ?? "";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const canRead = can("notifications:read");
  const canWrite = can("notifications:write");
  const resource = useStaffResource<Paginated<StaffNotification>>(
    canRead
      ? `/staff/notifications${queryString({ unread: unread ? "true" : "", type, page, pageSize: 25 })}`
      : null,
    staffNotificationListSchema,
    { refreshOnFocus: true }
  );
  const preferences = useStaffResource<StaffNotificationPreference[]>(
    canWrite ? "/staff/notifications/preferences" : null,
    staffNotificationPreferenceListSchema
  );
  const [preferenceValues, setPreferenceValues] = useState<Record<string, boolean>>({});
  const [editingPreferences, setEditingPreferences] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (!preferences.data) return;
    setPreferenceValues(
      Object.fromEntries(
        preferences.data.map((preference) => [preference.type, preference.enabled])
      )
    );
  }, [preferences.data]);

  if (!canRead) return <ModuleAccessDenied title="Alertes" />;
  const items = resource.data?.items ?? [];

  function setView(nextUnread: boolean) {
    router.replace(
      `/dashboard/notifications${queryString({ unread: nextUnread ? "true" : "", type })}`
    );
  }

  async function markAllRead() {
    if (!canWrite) return;
    setPending(true);
    setError(null);
    try {
      await staffMutation("/staff/notifications/read-all", "POST");
      setAnnouncement("Toutes les alertes ont été marquées comme lues.");
      resource.refresh();
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  async function openNotification(item: StaffNotification) {
    setError(null);
    if (!item.readAt && canWrite) {
      try {
        await staffMutation(`/staff/notifications/${item.id}/read`, "PATCH");
      } catch (caught) {
        setError(operationalError(caught));
        return;
      }
    }
    const path = safeNotificationActionPath(item.actionPath);
    if (path) router.push(path);
    else resource.refresh();
  }

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preferences.data || !canWrite) return;
    setPending(true);
    setError(null);
    try {
      await staffMutation("/staff/notifications/preferences", "PUT", {
        preferences: preferences.data.map((preference) => ({
          type: preference.type,
          enabled: preference.mandatory ? true : Boolean(preferenceValues[preference.type]),
        })),
      });
      setEditingPreferences(false);
      setAnnouncement("Vos préférences d’alertes ont été enregistrées.");
      preferences.refresh();
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Alertes"
        description="La boîte de réception persistante reste la source de vérité, même si les notifications du navigateur ne sont pas disponibles."
        actions={
          <div className={ops.buttonRow}>
            {canWrite ? (
              <button
                className={styles.button}
                type="button"
                onClick={() => {
                  setError(null);
                  setEditingPreferences(true);
                }}
              >
                <Settings2 aria-hidden="true" />
                Préférences
              </button>
            ) : null}
            {canWrite ? (
              <button
                className={`${styles.button} ${styles.primary}`}
                type="button"
                onClick={() => void markAllRead()}
                disabled={pending}
              >
                <CheckCheck aria-hidden="true" />
                Tout marquer comme lu
              </button>
            ) : null}
          </div>
        }
      />
      {announcement ? (
        <p className={ops.noticeSuccess} role="status">
          {announcement}
        </p>
      ) : null}
      {error && !editingPreferences ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <fieldset className={ops.pageTabs}>
        <legend className="sr-only">Afficher les alertes</legend>
        <button
          className={`${ops.tab} ${!unread ? ops.tabActive : ""}`}
          type="button"
          aria-pressed={!unread}
          onClick={() => setView(false)}
        >
          Toutes
        </button>
        <button
          className={`${ops.tab} ${unread ? ops.tabActive : ""}`}
          type="button"
          aria-pressed={unread}
          onClick={() => setView(true)}
        >
          Non lues
        </button>
        <label className={styles.field}>
          <span className="sr-only">Type d’alerte</span>
          <select
            className={styles.select}
            value={type}
            onChange={(event) =>
              router.replace(
                `/dashboard/notifications${queryString({ unread: unread ? "true" : "", type: event.target.value })}`
              )
            }
          >
            <option value="">Tous les types</option>
            {Object.entries(typeLabels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={items.length === 0}
        emptyTitle={unread ? "Aucune alerte non lue" : "Aucune alerte"}
        emptyMessage={
          unread ? "Vous êtes à jour." : "Les événements opérationnels apparaîtront ici."
        }
        retry={resource.refresh}
      >
        <section className={ops.notificationList} aria-label="Boîte de réception">
          {items.map((item) => (
            <article
              className={`${ops.notificationRow} ${!item.readAt ? ops.notificationUnread : ""}`}
              key={item.id}
            >
              <div className={ops.notificationContent}>
                <div className={ops.buttonRow}>
                  <ModuleBadge
                    label={typeLabels[item.type]}
                    tone={
                      item.type === "INTEGRATION_FAILURE" || item.type === "ROOM_ALERT"
                        ? "danger"
                        : !item.readAt
                          ? "warning"
                          : "neutral"
                    }
                  />
                  {!item.readAt ? <span>Non lue</span> : null}
                </div>
                <strong>{item.title}</strong>
                <span>
                  {formatDate(item.createdAt, {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              {safeNotificationActionPath(item.actionPath) || (!item.readAt && canWrite) ? (
                <button
                  className={styles.button}
                  type="button"
                  onClick={() => void openNotification(item)}
                >
                  {safeNotificationActionPath(item.actionPath) ? (
                    <>
                      <ExternalLink aria-hidden="true" />
                      Ouvrir
                    </>
                  ) : (
                    "Marquer comme lue"
                  )}
                </button>
              ) : null}
            </article>
          ))}
        </section>
        {resource.data ? (
          <Pagination
            page={resource.data.page}
            pageSize={resource.data.pageSize}
            total={resource.data.total}
            onPage={(nextPage) =>
              router.replace(
                `/dashboard/notifications${queryString({ unread: unread ? "true" : "", type, page: nextPage })}`
              )
            }
          />
        ) : null}
      </ResourceState>
      <ActionDialog
        open={editingPreferences}
        title="Préférences d’alertes"
        description="Les alertes obligatoires restent activées. Ces choix ne suppriment pas l’historique."
        submitLabel="Enregistrer"
        pending={pending}
        error={error}
        onClose={() => setEditingPreferences(false)}
        onSubmit={savePreferences}
      >
        {preferences.loading ? (
          <p className={styles.help}>Chargement…</p>
        ) : preferences.error ? (
          <p className={styles.error}>{preferences.error}</p>
        ) : (
          <div>
            {preferences.data?.map((preference) => (
              <label className={ops.preferenceRow} key={preference.type}>
                <span>
                  <strong>{typeLabels[preference.type]}</strong>
                  {preference.mandatory ? <small className={styles.help}>Obligatoire</small> : null}
                </span>
                <input
                  className={ops.switch}
                  type="checkbox"
                  checked={preference.mandatory || Boolean(preferenceValues[preference.type])}
                  disabled={preference.mandatory}
                  onChange={(event) =>
                    setPreferenceValues((current) => ({
                      ...current,
                      [preference.type]: event.target.checked,
                    }))
                  }
                />
              </label>
            ))}
          </div>
        )}
      </ActionDialog>
    </div>
  );
}
