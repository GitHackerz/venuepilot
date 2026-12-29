"use client";

import { type IntegrationStatus, integrationStatusListSchema } from "@venuepilot/contracts";
import type { LucideIcon } from "lucide-react";
import { Bell, CalendarDays, CreditCard, Mail, MessageCircle } from "lucide-react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { ModuleAccessDenied } from "./module-access";
import ops from "./operations.module.css";
import { formatDate, useStaffResource } from "./resource";
import { ModuleBadge, ModuleHeader, ResourceState, styles } from "./shared";

const icons: Record<IntegrationStatus["key"], LucideIcon> = {
  EMAIL: Mail,
  GOOGLE_CALENDAR: CalendarDays,
  WHATSAPP: MessageCircle,
  KONNECT: CreditCard,
  WEB_PUSH: Bell,
};

export function IntegrationsPage() {
  const { can } = useDashboardSession();
  const canRead = can("integrations:read");
  const resource = useStaffResource<IntegrationStatus[]>(
    canRead ? "/staff/integrations" : null,
    integrationStatusListSchema,
    { refreshOnFocus: true }
  );
  if (!canRead) return <ModuleAccessDenied title="Intégrations" />;
  const integrations = resource.data ?? [];
  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Intégrations"
        description="État des canaux réellement pris en charge. Les secrets et clés de fournisseur ne sont jamais exposés dans le navigateur."
      />
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={integrations.length === 0}
        emptyTitle="Aucune intégration déclarée"
        emptyMessage="Le serveur n’expose actuellement aucune capacité d’intégration."
        retry={resource.refresh}
      >
        <div className={ops.integrationGrid}>
          {integrations.map((integration) => {
            const Icon = icons[integration.key];
            const state = !integration.supported
              ? "Non prise en charge"
              : !integration.configured
                ? "Non configurée"
                : integration.healthy === false
                  ? "À vérifier"
                  : integration.healthy === true
                    ? "Opérationnelle"
                    : "Configurée";
            const tone =
              integration.healthy === false
                ? ("danger" as const)
                : integration.configured
                  ? ("success" as const)
                  : ("neutral" as const);
            return (
              <article className={ops.integrationCard} key={integration.key}>
                <div className={ops.cardHeading}>
                  <div className={ops.buttonRow}>
                    <Icon aria-hidden="true" />
                    <div>
                      <h2>{integration.label}</h2>
                      <p>{integration.detail}</p>
                    </div>
                  </div>
                  <ModuleBadge label={state} tone={tone} />
                </div>
                {integration.lastEventAt ? (
                  <p>
                    Dernier événement&nbsp;:{" "}
                    {formatDate(integration.lastEventAt, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                ) : (
                  <p>Aucun événement enregistré.</p>
                )}
              </article>
            );
          })}
        </div>
      </ResourceState>
    </div>
  );
}
