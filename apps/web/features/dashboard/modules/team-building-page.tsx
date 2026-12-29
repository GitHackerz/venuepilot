"use client";

import {
  type Paginated,
  type StaffAccessUser,
  type StaffTeamBuildingLead,
  staffAccessUserListSchema,
  staffTeamBuildingLeadListSchema,
  staffTeamBuildingLeadSchema,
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

type LeadStatus = StaffTeamBuildingLead["status"];

const leadStatuses: readonly LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "PROPOSAL",
  "CONFIRMED",
  "COMPLETED",
  "LOST",
];
const statusLabels: Record<LeadStatus, string> = {
  NEW: "Nouveau",
  CONTACTED: "Contacté",
  PROPOSAL: "Proposition",
  CONFIRMED: "Confirmé",
  COMPLETED: "Terminé",
  LOST: "Perdu",
};

function leadTone(status: LeadStatus) {
  if (status === "CONFIRMED" || status === "COMPLETED") return "success" as const;
  if (status === "NEW" || status === "PROPOSAL") return "warning" as const;
  if (status === "LOST") return "danger" as const;
  return "neutral" as const;
}

export function TeamBuildingPage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("query") ?? "";
  const status = searchParams.get("status") ?? "";
  const ownerId = searchParams.get("ownerId") ?? "";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const canRead = can("team-building:read");
  const resource = useStaffResource<Paginated<StaffTeamBuildingLead>>(
    canRead
      ? `/staff/team-building${queryString({ query, status, ownerId, page, pageSize: 25 })}`
      : null,
    staffTeamBuildingLeadListSchema
  );
  const staff = useStaffResource<Paginated<StaffAccessUser>>(
    can("staff:read") ? "/staff/users?page=1&pageSize=100&active=true" : null,
    staffAccessUserListSchema
  );

  if (!canRead) return <ModuleAccessDenied title="Team Building" />;
  const leads = resource.data?.items ?? [];

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    router.replace(
      `/dashboard/team-building${queryString({ query: String(form.get("query") ?? ""), status: String(form.get("status") ?? ""), ownerId: String(form.get("ownerId") ?? "") })}`
    );
  }

  function goToPage(nextPage: number) {
    router.replace(
      `/dashboard/team-building${queryString({ query, status, ownerId, page: nextPage })}`
    );
  }

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Team Building"
        description="Suivez chaque demande de la prise de contact à la clôture, avec une seule prochaine action claire."
      />
      <section className={ops.pipeline} aria-label="Répartition des demandes affichées">
        {leadStatuses.map((leadStatus) => {
          const count = leads.filter((lead) => lead.status === leadStatus).length;
          return (
            <div className={ops.pipelineColumn} key={leadStatus}>
              <strong>{statusLabels[leadStatus]}</strong>
              <span>
                {count} demande{count === 1 ? "" : "s"}
              </span>
            </div>
          );
        })}
      </section>
      <form className={ops.toolbar} onSubmit={filter}>
        <label className={styles.field}>
          <span>Rechercher</span>
          <input
            className={styles.input}
            name="query"
            type="search"
            defaultValue={query}
            autoComplete="off"
            placeholder="Entreprise, contact, référence…"
          />
        </label>
        <label className={styles.field}>
          <span>Étape</span>
          <select className={styles.select} name="status" defaultValue={status}>
            <option value="">Toutes</option>
            {leadStatuses.map((value) => (
              <option value={value} key={value}>
                {statusLabels[value]}
              </option>
            ))}
          </select>
        </label>
        {can("staff:read") ? (
          <label className={styles.field}>
            <span>Responsable</span>
            <select className={styles.select} name="ownerId" defaultValue={ownerId}>
              <option value="">Tous</option>
              {staff.data?.items.map((person) => (
                <option value={person.id} key={person.id}>
                  {person.fullName}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <input type="hidden" name="ownerId" value={ownerId} />
        )}
        <button className={`${styles.button} ${styles.primary}`} type="submit">
          <Search aria-hidden="true" />
          Filtrer
        </button>
      </form>
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={leads.length === 0}
        emptyTitle="Aucune demande"
        emptyMessage="Aucune demande ne correspond aux filtres sélectionnés."
        retry={resource.refresh}
      >
        <section className={styles.panel} aria-label="Demandes Team Building">
          <div className={`${styles.tableWrap} ${ops.desktopOnly}`}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Entreprise</th>
                  <th>Contact</th>
                  <th>Participants</th>
                  <th>Date souhaitée</th>
                  <th>Responsable</th>
                  <th>Étape</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id}>
                    <td>
                      <Link className={ops.tableLink} href={`/dashboard/team-building/${lead.id}`}>
                        {lead.company}
                      </Link>
                      <br />
                      <span className={styles.help}>{lead.reference}</span>
                    </td>
                    <td>
                      {lead.contactName}
                      <br />
                      <span className={styles.help}>{lead.phone ?? lead.email}</span>
                    </td>
                    <td>{lead.participantCount}</td>
                    <td>{lead.preferredDate ? formatDate(lead.preferredDate) : "À définir"}</td>
                    <td>{lead.owner?.fullName ?? "Non attribué"}</td>
                    <td>
                      <ModuleBadge label={statusLabels[lead.status]} tone={leadTone(lead.status)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={ops.mobileOnly}>
            {leads.map((lead) => (
              <article className={ops.listCard} key={lead.id}>
                <div className={ops.cardHeading}>
                  <div>
                    <h2>{lead.company}</h2>
                    <p>
                      {lead.contactName} · {lead.participantCount} participants
                    </p>
                  </div>
                  <ModuleBadge label={statusLabels[lead.status]} tone={leadTone(lead.status)} />
                </div>
                <p className={styles.help}>
                  {lead.preferredDate
                    ? `Souhaité le ${formatDate(lead.preferredDate)}`
                    : "Date à définir"}{" "}
                  · {lead.owner?.fullName ?? "Non attribué"}
                </p>
                {lead.phone ? (
                  <a className={`${styles.button} ${styles.primary}`} href={`tel:${lead.phone}`}>
                    <Phone aria-hidden="true" />
                    Appeler
                  </a>
                ) : null}
                <Link className={styles.button} href={`/dashboard/team-building/${lead.id}`}>
                  Ouvrir la demande
                </Link>
              </article>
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

export function TeamBuildingDetailPage({ leadId }: { leadId: string }) {
  const { can } = useDashboardSession();
  const canRead = can("team-building:read");
  const canWrite = can("team-building:write");
  const resource = useStaffResource<StaffTeamBuildingLead>(
    canRead ? `/staff/team-building/${encodeURIComponent(leadId)}` : null,
    staffTeamBuildingLeadSchema
  );
  const staff = useStaffResource<Paginated<StaffAccessUser>>(
    canWrite && can("staff:read") ? "/staff/users?page=1&pageSize=100&active=true" : null,
    staffAccessUserListSchema
  );
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  if (!canRead) return <ModuleAccessDenied title="Demande Team Building" />;

  async function updateLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resource.data || !canWrite) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await staffMutation(`/staff/team-building/${leadId}`, "PATCH", {
        version: resource.data.version,
        status: String(form.get("status") ?? resource.data.status),
        ownerId: String(form.get("ownerId") ?? "") || null,
      });
      setEditing(false);
      setAnnouncement("La demande a été mise à jour.");
      resource.refresh();
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    const formElement = event.currentTarget;
    const body = String(new FormData(formElement).get("body") ?? "").trim();
    if (!body) return;
    setPending(true);
    setError(null);
    try {
      await staffMutation(`/staff/team-building/${leadId}/notes`, "POST", { body });
      formElement.reset();
      setAnnouncement("La note interne a été ajoutée.");
      resource.refresh();
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  const lead = resource.data;
  return (
    <div className={styles.page}>
      <Link className={ops.plainLink} href="/dashboard/team-building">
        <ArrowLeft aria-hidden="true" /> Retour aux demandes
      </Link>
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={!lead}
        emptyTitle="Demande introuvable"
        emptyMessage="Cette demande n’existe plus ou n’est pas accessible."
        retry={resource.refresh}
      >
        {lead ? (
          <>
            <ModuleHeader
              title={lead.company}
              description={`${lead.reference} · ${lead.participantCount} participants`}
              actions={
                <div className={ops.buttonRow}>
                  {lead.phone ? (
                    <a className={`${styles.button} ${styles.primary}`} href={`tel:${lead.phone}`}>
                      <Phone aria-hidden="true" />
                      Appeler
                    </a>
                  ) : null}
                  <a className={styles.button} href={`mailto:${lead.email}`}>
                    <Mail aria-hidden="true" />
                    Écrire
                  </a>
                  {canWrite ? (
                    <button
                      className={styles.button}
                      type="button"
                      onClick={() => {
                        setError(null);
                        setEditing(true);
                      }}
                    >
                      Mettre à jour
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
            {error && !editing ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
            <div className={ops.split}>
              <div className={ops.sectionStack}>
                <section className={ops.detailCard}>
                  <div className={ops.cardHeading}>
                    <div>
                      <h2>Détails</h2>
                      <p>Reçue le {formatDate(lead.createdAt)}</p>
                    </div>
                    <ModuleBadge label={statusLabels[lead.status]} tone={leadTone(lead.status)} />
                  </div>
                  <dl className={ops.dataList}>
                    <div>
                      <dt>Contact</dt>
                      <dd>{lead.contactName}</dd>
                    </div>
                    <div>
                      <dt>Responsable</dt>
                      <dd>{lead.owner?.fullName ?? "Non attribué"}</dd>
                    </div>
                    <div>
                      <dt>E-mail</dt>
                      <dd>
                        <a className={ops.plainLink} href={`mailto:${lead.email}`}>
                          {lead.email}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt>Téléphone</dt>
                      <dd>
                        {lead.phone ? (
                          <a className={ops.plainLink} href={`tel:${lead.phone}`}>
                            {lead.phone}
                          </a>
                        ) : (
                          "Non renseigné"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Date souhaitée</dt>
                      <dd>{lead.preferredDate ? formatDate(lead.preferredDate) : "À définir"}</dd>
                    </div>
                    <div>
                      <dt>Langue</dt>
                      <dd>{lead.locale.toUpperCase()}</dd>
                    </div>
                  </dl>
                  {lead.message ? (
                    <div>
                      <h3 className={ops.sectionHeading}>Message</h3>
                      <p>{lead.message}</p>
                    </div>
                  ) : null}
                </section>
                <section className={ops.detailCard}>
                  <h2 className={ops.sectionHeading}>Notes internes</h2>
                  {lead.notes.length ? (
                    <div className={ops.timeline}>
                      {lead.notes.map((note) => (
                        <article className={ops.timelineItem} key={note.id}>
                          <h3>{note.author.fullName}</h3>
                          <p>{note.body}</p>
                          <p>{formatDate(note.createdAt)}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>Aucune note.</p>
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
                        {pending ? "Ajout…" : "Ajouter"}
                      </button>
                    </form>
                  ) : null}
                </section>
              </div>
              <section className={`${ops.detailCard} ${ops.stickyAside}`}>
                <h2 className={ops.sectionHeading}>Historique</h2>
                {lead.history.length ? (
                  <div className={ops.timeline}>
                    {lead.history.map((item) => (
                      <article className={ops.timelineItem} key={item.id}>
                        <h3>{statusLabels[item.toStatus]}</h3>
                        <p>
                          {item.fromStatus ? `${statusLabels[item.fromStatus]} → ` : ""}
                          {statusLabels[item.toStatus]}
                        </p>
                        <p>
                          {item.actorName} · {formatDate(item.occurredAt)}
                        </p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p>Aucun changement enregistré.</p>
                )}
              </section>
            </div>
            <ActionDialog
              open={editing}
              title="Mettre à jour la demande"
              description="La modification est historisée par le serveur."
              submitLabel="Enregistrer"
              pending={pending}
              error={error}
              onClose={() => setEditing(false)}
              onSubmit={updateLead}
            >
              <div className={ops.formGrid}>
                <label className={styles.field}>
                  <span>Étape</span>
                  <select className={styles.select} name="status" defaultValue={lead.status}>
                    {leadStatuses.map((value) => (
                      <option value={value} key={value}>
                        {statusLabels[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Responsable</span>
                  <select
                    className={styles.select}
                    name="ownerId"
                    defaultValue={lead.owner?.id ?? ""}
                  >
                    <option value="">Non attribué</option>
                    {staff.data?.items.map((person) => (
                      <option value={person.id} key={person.id}>
                        {person.fullName}
                      </option>
                    ))}
                    {lead.owner &&
                    !staff.data?.items.some((person) => person.id === lead.owner?.id) ? (
                      <option value={lead.owner.id}>{lead.owner.fullName}</option>
                    ) : null}
                  </select>
                </label>
              </div>
            </ActionDialog>
          </>
        ) : null}
      </ResourceState>
    </div>
  );
}
