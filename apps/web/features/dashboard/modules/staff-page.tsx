"use client";

import {
  type Paginated,
  type StaffAccessUser,
  type StaffRoleDetail,
  staffAccessUserListSchema,
  staffRoleDetailListSchema,
} from "@venuepilot/contracts";
import { Pencil, Search, UserPlus } from "lucide-react";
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

type StaffAction = { kind: "create" } | { kind: "edit"; person: StaffAccessUser };

export function StaffPage() {
  const { user, can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("query") ?? "";
  const activeParam = searchParams.get("active") ?? "";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const canRead = can("staff:read");
  const canWrite = can("staff:write");
  const resource = useStaffResource<Paginated<StaffAccessUser>>(
    canRead
      ? `/staff/users${queryString({ query, active: activeParam, page, pageSize: 25 })}`
      : null,
    staffAccessUserListSchema
  );
  const roles = useStaffResource<StaffRoleDetail[]>(
    canWrite ? "/staff/roles" : null,
    staffRoleDetailListSchema
  );
  const [action, setAction] = useState<StaffAction | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  if (!canRead) return <ModuleAccessDenied title="Équipe & accès" />;
  const people = resource.data?.items ?? [];

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    router.replace(
      `/dashboard/staff${queryString({ query: String(form.get("query") ?? ""), active: String(form.get("active") ?? "") })}`
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || !canWrite) return;
    const form = new FormData(event.currentTarget);
    const roleKeys = form.getAll("roleKeys").map(String);
    if (roleKeys.length === 0) {
      setError("Sélectionnez au moins un rôle.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      if (action.kind === "create") {
        await staffMutation("/staff/users", "POST", {
          fullName: String(form.get("fullName") ?? ""),
          email: String(form.get("email") ?? ""),
          roleKeys,
        });
        setAnnouncement(
          "Le compte a été créé. Aucun mot de passe n’a été affiché ou transmis par cette interface."
        );
      } else {
        await staffMutation(`/staff/users/${action.person.id}`, "PATCH", {
          version: action.person.version,
          fullName: String(form.get("fullName") ?? ""),
          active: action.person.id === user.id ? action.person.active : form.get("active") === "on",
          roleKeys,
        });
        setAnnouncement(
          "Les accès ont été mis à jour. Une désactivation révoque les sessions actives côté serveur."
        );
      }
      setAction(null);
      resource.refresh();
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  async function requestPasswordReset(person: StaffAccessUser) {
    if (!canWrite) return;
    setPending(true);
    setError(null);
    try {
      await staffMutation(`/staff/users/${person.id}/password-reset`, "POST");
      setAction(null);
      setAnnouncement(
        "La procédure sécurisée de réinitialisation a été déclenchée. Aucun mot de passe n’a été révélé."
      );
    } catch (caught) {
      setError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Équipe & accès"
        description="Gérez les comptes et rôles sans afficher de secret. Les permissions sont toujours appliquées par l’API."
        actions={
          canWrite ? (
            <button
              className={`${styles.button} ${styles.primary}`}
              type="button"
              onClick={() => {
                setError(null);
                setAction({ kind: "create" });
              }}
            >
              <UserPlus aria-hidden="true" />
              Créer un compte
            </button>
          ) : null
        }
      />
      {announcement ? (
        <p className={ops.noticeSuccess} role="status">
          {announcement}
        </p>
      ) : null}
      {error && !action ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <form className={`${ops.toolbar} ${ops.toolbarCompact}`} onSubmit={filter}>
        <label className={styles.field}>
          <span>Rechercher</span>
          <input
            className={styles.input}
            name="query"
            type="search"
            defaultValue={query}
            autoComplete="off"
            placeholder="Nom ou e-mail…"
          />
        </label>
        <label className={styles.field}>
          <span>État du compte</span>
          <select className={styles.select} name="active" defaultValue={activeParam}>
            <option value="">Tous</option>
            <option value="true">Actif</option>
            <option value="false">Désactivé</option>
          </select>
        </label>
        <button className={`${styles.button} ${styles.primary}`} type="submit">
          <Search aria-hidden="true" />
          Filtrer
        </button>
      </form>
      <ResourceState
        loading={resource.loading}
        error={resource.error}
        empty={people.length === 0}
        emptyTitle="Aucun membre"
        emptyMessage="Aucun compte ne correspond aux filtres sélectionnés."
        retry={resource.refresh}
      >
        <section className={styles.panel} aria-label="Comptes du personnel">
          <div className={`${styles.tableWrap} ${ops.desktopOnly}`}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Membre</th>
                  <th>Rôles</th>
                  <th>État</th>
                  <th>Dernière activité</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <strong>{person.fullName}</strong>
                      <br />
                      <span className={styles.help}>{person.email}</span>
                    </td>
                    <td>{person.roles.map((role) => role.name).join(", ")}</td>
                    <td>
                      <ModuleBadge
                        label={person.active ? "Actif" : "Désactivé"}
                        tone={person.active ? "success" : "danger"}
                      />
                    </td>
                    <td>
                      {person.lastActivityAt
                        ? formatDate(person.lastActivityAt, {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Jamais"}
                    </td>
                    <td>
                      {canWrite ? (
                        <button
                          className={styles.iconButton}
                          type="button"
                          aria-label={`Modifier les accès de ${person.fullName}`}
                          onClick={() => {
                            setError(null);
                            setAction({ kind: "edit", person });
                          }}
                        >
                          <Pencil aria-hidden="true" />
                        </button>
                      ) : (
                        <span className={styles.help}>Lecture seule</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={ops.mobileOnly}>
            {people.map((person) => (
              <article className={ops.listCard} key={person.id}>
                <div className={ops.cardHeading}>
                  <div>
                    <h2>{person.fullName}</h2>
                    <p>{person.email}</p>
                  </div>
                  <ModuleBadge
                    label={person.active ? "Actif" : "Désactivé"}
                    tone={person.active ? "success" : "danger"}
                  />
                </div>
                <p className={styles.help}>
                  {person.roles.map((role) => role.name).join(", ") || "Aucun rôle"}
                </p>
                {canWrite ? (
                  <button
                    className={styles.button}
                    type="button"
                    onClick={() => {
                      setError(null);
                      setAction({ kind: "edit", person });
                    }}
                  >
                    <Pencil aria-hidden="true" />
                    Modifier les accès
                  </button>
                ) : null}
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
                  `/dashboard/staff${queryString({ query, active: activeParam, page: nextPage })}`
                )
              }
            />
          ) : null}
        </section>
      </ResourceState>
      <ActionDialog
        open={action !== null}
        title={
          action?.kind === "create"
            ? "Créer un compte staff"
            : `Modifier · ${action?.person.fullName ?? ""}`
        }
        description="Le rôle détermine les capacités visibles, mais chaque requête reste contrôlée par l’API."
        submitLabel={action?.kind === "create" ? "Créer le compte" : "Enregistrer les accès"}
        pending={pending}
        error={error}
        onClose={() => setAction(null)}
        onSubmit={submit}
      >
        {action ? (
          <StaffFields
            action={action}
            roles={roles.data ?? []}
            currentUserId={user.id}
            pending={pending}
            onPasswordReset={requestPasswordReset}
          />
        ) : null}
      </ActionDialog>
    </div>
  );
}

function StaffFields({
  action,
  roles,
  currentUserId,
  pending,
  onPasswordReset,
}: {
  action: StaffAction;
  roles: StaffRoleDetail[];
  currentUserId: string;
  pending: boolean;
  onPasswordReset: (person: StaffAccessUser) => void;
}) {
  const person = action.kind === "edit" ? action.person : null;
  const assigned = new Set(person?.roles.map((role) => role.key) ?? []);
  return (
    <div className={ops.sectionStack}>
      <div className={ops.formGrid}>
        <label className={styles.field}>
          <span>Nom complet</span>
          <input
            className={styles.input}
            name="fullName"
            defaultValue={person?.fullName ?? ""}
            minLength={2}
            maxLength={120}
            required
          />
        </label>
        {action.kind === "create" ? (
          <label className={styles.field}>
            <span>E-mail professionnel</span>
            <input
              className={styles.input}
              name="email"
              type="email"
              autoComplete="off"
              spellCheck={false}
              maxLength={254}
              required
            />
          </label>
        ) : (
          <div className={styles.field}>
            <span>E-mail</span>
            <p>{person?.email}</p>
          </div>
        )}
      </div>
      <fieldset className={ops.formSection}>
        <legend className={ops.sectionHeading}>Rôles</legend>
        {roles.length ? (
          roles.map((role) => (
            <label className={ops.preferenceRow} key={role.key}>
              <span>
                <strong>{role.name}</strong>
                <small className={styles.help}>
                  {role.permissions.length} permission{role.permissions.length === 1 ? "" : "s"}
                </small>
              </span>
              <input
                className={ops.switch}
                type="checkbox"
                name="roleKeys"
                value={role.key}
                defaultChecked={assigned.has(role.key)}
              />
            </label>
          ))
        ) : (
          <p className={styles.help}>
            Les rôles ne sont pas disponibles. Réessayez avant d’enregistrer.
          </p>
        )}
      </fieldset>
      {person ? (
        <>
          <label className={ops.preferenceRow}>
            <span>
              <strong>Compte actif</strong>
              <small className={styles.help}>
                {person.id === currentUserId
                  ? "Vous ne pouvez pas vous désactiver depuis votre propre session."
                  : "La désactivation révoque les sessions actives."}
              </small>
            </span>
            <input
              className={ops.switch}
              type="checkbox"
              name="active"
              defaultChecked={person.active}
              disabled={person.id === currentUserId}
            />
          </label>
          <button
            className={styles.button}
            type="button"
            disabled={pending}
            onClick={() => onPasswordReset(person)}
          >
            Envoyer une réinitialisation sécurisée
          </button>
        </>
      ) : null}
    </div>
  );
}
