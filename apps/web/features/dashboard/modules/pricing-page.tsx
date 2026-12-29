"use client";

import { type StaffPriceVersion, type StaffPricing, staffPricingSchema } from "@venuepilot/contracts";
import type { FormEvent } from "react";
import { useState } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { ModuleAccessDenied } from "./module-access";
import { priceVersionTiers } from "./operations";
import ops from "./operations.module.css";
import {
  formatDate,
  formatMoney,
  localBusinessDate,
  moveDate,
  operationalError,
  staffMutation,
  useStaffResource,
} from "./resource";
import { ModuleBadge, ModuleHeader, ResourceState, styles } from "./shared";

export function PricingPage() {
  const { can } = useDashboardSession();
  const canRead = can("pricing:read");
  const canWrite = can("pricing:write");
  const resource = useStaffResource<StaffPricing>(
    canRead ? "/staff/pricing" : null,
    staffPricingSchema
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  if (!canRead) return <ModuleAccessDenied title="Tarification" />;

  async function createVersion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = resource.data?.current;
    if (!canWrite || !current) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await staffMutation("/staff/pricing/versions", "POST", {
        effectiveFrom: String(form.get("effectiveFrom") ?? ""),
        tiers: priceVersionTiers(current.tiers, (tierId) => String(form.get(`amount_${tierId}`))),
      });
      setAnnouncement(
        "La nouvelle version tarifaire a été enregistrée. Les réservations existantes conservent leur prix."
      );
      resource.refresh();
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  const data = resource.data;
  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Tarification"
        description="Consultez les paliers applicables et créez une nouvelle version datée. Aucun prix déjà capturé sur une réservation n’est réécrit."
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
        empty={!data}
        emptyTitle="Aucune tarification"
        emptyMessage="Aucune règle tarifaire n’est disponible dans la base."
        retry={resource.refresh}
      >
        {data ? (
          <>
            <div className={ops.metricStrip}>
              <div className={ops.metric}>
                <span>Version active</span>
                <strong>{data.current ? formatDate(data.current.effectiveFrom) : "Aucune"}</strong>
              </div>
              <div className={ops.metric}>
                <span>Paliers actifs</span>
                <strong>{data.current?.tiers.length ?? 0}</strong>
              </div>
              <div className={ops.metric}>
                <span>Versions planifiées</span>
                <strong>{data.scheduled.length}</strong>
              </div>
              <div className={ops.metric}>
                <span>Réservations protégées</span>
                <strong>{data.bookingsWithSnapshots}</strong>
              </div>
            </div>
            <section className={styles.panel}>
              <header className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>Tarifs actifs</h2>
                  <p className={styles.panelMeta}>
                    {data.current
                      ? `Applicables depuis le ${formatDate(data.current.effectiveFrom)}`
                      : "Aucune version active"}
                  </p>
                </div>
                {data.current?.active ? <ModuleBadge label="Actif" tone="success" /> : null}
              </header>
              <div className={styles.panelBody}>
                {data.current ? (
                  <VersionTiers version={data.current} />
                ) : (
                  <p className={styles.help}>Aucun palier actif.</p>
                )}
              </div>
            </section>
            {data.scheduled.length ? (
              <section className={styles.panel}>
                <header className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>Versions planifiées</h2>
                    <p className={styles.panelMeta}>
                      Elles prendront effet automatiquement à la date enregistrée.
                    </p>
                  </div>
                </header>
                <div className={styles.panelBody}>
                  <div className={ops.sectionStack}>
                    {data.scheduled.map((version) => (
                      <article className={ops.detailCard} key={version.effectiveFrom}>
                        <h3 className={ops.sectionHeading}>
                          À partir du {formatDate(version.effectiveFrom)}
                        </h3>
                        <VersionTiers version={version} />
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}
            {canWrite && data.current ? (
              <form className={ops.formSection} onSubmit={createVersion}>
                <div className={ops.cardHeading}>
                  <div>
                    <h2>Nouvelle version</h2>
                    <p>
                      Seuls les montants approuvés peuvent changer. Les bornes et la devise restent
                      celles de la version active.
                    </p>
                  </div>
                </div>
                <p className={styles.notice}>
                  <strong>Les réservations existantes gardent leur prix d’origine.</strong> La
                  modification ne s’applique qu’aux nouveaux calculs après la date choisie.
                </p>
                <label className={styles.field}>
                  <span>Date d’effet</span>
                  <input
                    className={styles.input}
                    name="effectiveFrom"
                    type="date"
                    min={moveDate(localBusinessDate(), 1)}
                    required
                  />
                </label>
                <div className={ops.sectionStack}>
                  {data.current.tiers.map((tier, index) => (
                    <fieldset className={ops.formSection} key={tier.id}>
                      <legend className={ops.sectionHeading}>
                        Palier {index + 1} · {tier.minPlayers}
                        {tier.maxPlayers ? `–${tier.maxPlayers}` : "+"} joueurs
                      </legend>
                      <label className={styles.field}>
                        <span>Nouveau prix par joueur ({tier.pricePerPlayer.currency})</span>
                        <input
                          className={styles.input}
                          name={`amount_${tier.id}`}
                          type="number"
                          min="0"
                          step="0.001"
                          inputMode="decimal"
                          defaultValue={(tier.pricePerPlayer.amount / 1000)
                            .toFixed(3)
                            .replace(/\.000$/, "")}
                          required
                        />
                      </label>
                    </fieldset>
                  ))}
                </div>
                <button
                  className={`${styles.button} ${styles.primary}`}
                  type="submit"
                  disabled={pending}
                >
                  {pending ? "Enregistrement…" : "Créer la version"}
                </button>
              </form>
            ) : (
              <p className={styles.help}>
                {canWrite
                  ? "Une version active est nécessaire pour créer une version future."
                  : "Vous disposez d’un accès en lecture seule."}
              </p>
            )}
            {data.history.length ? (
              <details className={`${ops.detailCard} ${ops.details}`}>
                <summary>
                  Consulter {data.history.length} ancienne{data.history.length === 1 ? "" : "s"}{" "}
                  version{data.history.length === 1 ? "" : "s"}
                </summary>
                <div className={ops.sectionStack}>
                  {data.history.map((version) => (
                    <article key={`${version.effectiveFrom}-${version.effectiveTo}`}>
                      <h3 className={ops.sectionHeading}>
                        {formatDate(version.effectiveFrom)} —{" "}
                        {version.effectiveTo ? formatDate(version.effectiveTo) : "sans fin"}
                      </h3>
                      <VersionTiers version={version} />
                    </article>
                  ))}
                </div>
              </details>
            ) : null}
          </>
        ) : null}
      </ResourceState>
    </div>
  );
}

function VersionTiers({ version }: { version: StaffPriceVersion }) {
  return (
    <div className={ops.sectionStack}>
      {version.tiers.map((tier) => (
        <div className={ops.rowBetween} key={tier.id}>
          <span>
            {tier.minPlayers}
            {tier.maxPlayers ? `–${tier.maxPlayers}` : "+"} joueurs
          </span>
          <strong>
            {formatMoney(tier.pricePerPlayer.amount, tier.pricePerPlayer.currency)} / joueur
          </strong>
        </div>
      ))}
    </div>
  );
}
