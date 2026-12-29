"use client";

import {
  type IntegrationStatus,
  integrationStatusListSchema,
  type StaffVenueSettings,
  staffVenueSettingsSchema,
} from "@venuepilot/contracts";
import Link from "next/link";
import type { FormEvent } from "react";
import { useState } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { InstallDashboardApp } from "@/features/dashboard/pwa/install-dashboard-app";
import { ModuleAccessDenied } from "./module-access";
import ops from "./operations.module.css";
import { operationalError, staffMutation, useStaffResource } from "./resource";
import { ModuleHeader, ResourceState, styles } from "./shared";

export function SettingsPage() {
  const { can } = useDashboardSession();
  const canRead = can("settings:read");
  const canWrite = can("settings:write");
  const resource = useStaffResource<StaffVenueSettings>(
    canRead ? "/staff/settings/venue" : null,
    staffVenueSettingsSchema
  );
  const integrations = useStaffResource<IntegrationStatus[]>(
    can("integrations:read") ? "/staff/integrations" : null,
    integrationStatusListSchema
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  if (!canRead) return <ModuleAccessDenied title="Paramètres" />;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resource.data || !canWrite) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await staffMutation("/staff/settings/venue", "PATCH", {
        version: resource.data.version,
        name: String(form.get("name") ?? ""),
        city: String(form.get("city") ?? ""),
        neighborhood: String(form.get("neighborhood") ?? ""),
        streetAddress: String(form.get("streetAddress") ?? "") || null,
        phone: String(form.get("phone") ?? ""),
        email: String(form.get("email") ?? "") || null,
        mapUrl: String(form.get("mapUrl") ?? ""),
        teamBuildingMinParticipants: Number(form.get("teamBuildingMinParticipants")),
        teamBuildingMaxParticipants: Number(form.get("teamBuildingMaxParticipants")),
      });
      setAnnouncement("Les informations de l’établissement ont été enregistrées.");
      resource.refresh();
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Paramètres"
        description="Modifiez uniquement les informations métier déjà approuvées et installez l’outil sur cet appareil."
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
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={!resource.data}
        emptyTitle="Paramètres indisponibles"
        emptyMessage="Les informations de l’établissement ne sont pas disponibles."
        retry={resource.refresh}
      >
        {resource.data ? (
          <div className={ops.split}>
            <form className={ops.formSection} onSubmit={save} key={resource.data.version}>
              <div>
                <h2 className={ops.sectionHeading}>Établissement</h2>
                <p className={ops.sectionCopy}>
                  Ces données alimentent les surfaces publiques et opérationnelles qui les
                  consomment.
                </p>
              </div>
              <div className={ops.formGrid}>
                <label className={`${styles.field} ${ops.full}`}>
                  <span>Nom</span>
                  <input
                    className={styles.input}
                    name="name"
                    autoComplete="organization"
                    maxLength={160}
                    defaultValue={resource.data.name}
                    required
                    disabled={!canWrite}
                  />
                </label>
                <label className={styles.field}>
                  <span>Ville</span>
                  <input
                    className={styles.input}
                    name="city"
                    autoComplete="address-level2"
                    maxLength={120}
                    defaultValue={resource.data.city}
                    disabled={!canWrite}
                  />
                </label>
                <label className={styles.field}>
                  <span>Quartier</span>
                  <input
                    className={styles.input}
                    name="neighborhood"
                    autoComplete="address-level3"
                    maxLength={120}
                    defaultValue={resource.data.neighborhood}
                    disabled={!canWrite}
                  />
                </label>
                <label className={`${styles.field} ${ops.full}`}>
                  <span>Adresse</span>
                  <input
                    className={styles.input}
                    name="streetAddress"
                    autoComplete="street-address"
                    maxLength={240}
                    defaultValue={resource.data.streetAddress ?? ""}
                    disabled={!canWrite}
                  />
                </label>
                <label className={styles.field}>
                  <span>Téléphone</span>
                  <input
                    className={styles.input}
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={24}
                    defaultValue={resource.data.phone}
                    required
                    disabled={!canWrite}
                  />
                </label>
                <label className={styles.field}>
                  <span>E-mail</span>
                  <input
                    className={styles.input}
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    maxLength={254}
                    defaultValue={resource.data.email ?? ""}
                    disabled={!canWrite}
                  />
                </label>
                <label className={`${styles.field} ${ops.full}`}>
                  <span>Lien cartographique</span>
                  <input
                    className={styles.input}
                    name="mapUrl"
                    type="url"
                    autoComplete="off"
                    maxLength={2048}
                    defaultValue={resource.data.mapUrl}
                    required
                    disabled={!canWrite}
                  />
                </label>
                <label className={styles.field}>
                  <span>Team Building · participants minimum</span>
                  <input
                    className={styles.input}
                    name="teamBuildingMinParticipants"
                    type="number"
                    min={1}
                    max={32767}
                    defaultValue={resource.data.teamBuildingMinParticipants}
                    required
                    disabled={!canWrite}
                  />
                </label>
                <label className={styles.field}>
                  <span>Team Building · participants maximum</span>
                  <input
                    className={styles.input}
                    name="teamBuildingMaxParticipants"
                    type="number"
                    min={resource.data.teamBuildingMinParticipants}
                    max={32767}
                    defaultValue={resource.data.teamBuildingMaxParticipants}
                    required
                    disabled={!canWrite}
                  />
                </label>
              </div>
              <dl className={ops.dataList}>
                <div>
                  <dt>Fuseau horaire</dt>
                  <dd>{resource.data.timezone}</dd>
                </div>
                <div>
                  <dt>Pays</dt>
                  <dd>{resource.data.countryCode}</dd>
                </div>
                <div>
                  <dt>Coordonnées</dt>
                  <dd>
                    {resource.data.latitude !== null && resource.data.longitude !== null
                      ? `${resource.data.latitude}, ${resource.data.longitude}`
                      : "Non renseignées"}
                  </dd>
                </div>
                <div>
                  <dt>Dernière mise à jour</dt>
                  <dd>
                    {new Intl.DateTimeFormat("fr-TN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Africa/Tunis",
                    }).format(new Date(resource.data.updatedAt))}
                  </dd>
                </div>
              </dl>
              {canWrite ? (
                <button
                  className={`${styles.button} ${styles.primary}`}
                  type="submit"
                  disabled={pending}
                >
                  {pending ? "Enregistrement…" : "Enregistrer"}
                </button>
              ) : (
                <p className={styles.help}>Vous disposez d’un accès en lecture seule.</p>
              )}
            </form>
            <aside className={`${ops.stickyAside} ${ops.sectionStack}`}>
              <InstallDashboardApp />
              <NotificationSetup
                integrations={integrations.data}
                canOpenPreferences={can("notifications:read")}
              />
            </aside>
          </div>
        ) : null}
      </ResourceState>
    </div>
  );
}

function NotificationSetup({
  integrations,
  canOpenPreferences,
}: {
  integrations: IntegrationStatus[] | null;
  canOpenPreferences: boolean;
}) {
  const push = integrations?.find((integration) => integration.key === "WEB_PUSH");
  return (
    <section className={ops.detailCard}>
      <h2 className={ops.sectionHeading}>Alertes sur cet appareil</h2>
      {push ? (
        <p>{push.detail}</p>
      ) : (
        <p>
          Les alertes restent disponibles dans la boîte de réception. L’activation navigateur n’est
          proposée qu’après configuration sécurisée du service push.
        </p>
      )}
      {push?.configured ? (
        <p className={styles.notice}>
          L’inscription de cet appareil nécessite encore la clé publique approuvée par le serveur.
          Aucun consentement navigateur n’est demandé automatiquement.
        </p>
      ) : null}
      {canOpenPreferences ? (
        <Link className={styles.button} href="/dashboard/notifications">
          Choisir mes alertes
        </Link>
      ) : null}
    </section>
  );
}
