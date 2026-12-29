"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { clearDashboardCaches } from "@/features/dashboard/pwa/dashboard-pwa-controller";
import { StaffApiError, staffApi } from "@/services/staff-api";
import { DashboardButton, Field, InlineAlert } from "../core/primitives";
import { useDashboardSession } from "../core/session-context";
import styles from "../modules/modules.module.css";
import ops from "../modules/operations.module.css";
import { ModuleHeader } from "../modules/shared";

function changePasswordError(error: unknown): string {
  if (error instanceof StaffApiError && error.code === "CURRENT_PASSWORD_INVALID") {
    return "Le mot de passe actuel est incorrect.";
  }
  if (error instanceof StaffApiError && error.status === 429) {
    return "Trop de tentatives. Patientez avant de réessayer.";
  }
  return "Le mot de passe n’a pas pu être modifié. Vérifiez votre connexion puis réessayez.";
}

export function ProfilePage() {
  const { user } = useDashboardSession();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmation = String(form.get("confirmation") ?? "");
    if (newPassword !== confirmation) {
      setError("Les deux nouveaux mots de passe ne correspondent pas.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await staffApi.changePassword(currentPassword, newPassword);
      await clearDashboardCaches().catch(() => undefined);
      window.location.replace("/dashboard/connexion?reason=password-changed");
    } catch (caught) {
      setError(changePasswordError(caught));
      setPending(false);
    }
  }

  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Mon profil"
        description="Consultez votre compte et protégez l’accès à vos outils d’exploitation."
      />
      <form className={`${ops.formSection} ${ops.securityForm}`} onSubmit={submit}>
        <div>
          <h2 className={ops.sectionHeading}>Sécurité du compte</h2>
          <p className={ops.sectionCopy}>
            {user.fullName} · {user.email}
          </p>
        </div>
        {error ? <InlineAlert>{error}</InlineAlert> : null}
        <Field label="Mot de passe actuel" htmlFor="current-password">
          <input
            className="ds-input"
            id="current-password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            minLength={12}
            required
          />
        </Field>
        <div className={ops.formGrid}>
          <Field
            label="Nouveau mot de passe"
            htmlFor="profile-new-password"
            hint="12 caractères minimum."
          >
            <input
              className="ds-input"
              id="profile-new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
          </Field>
          <Field label="Confirmer le nouveau mot de passe" htmlFor="profile-password-confirmation">
            <input
              className="ds-input"
              id="profile-password-confirmation"
              name="confirmation"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
          </Field>
        </div>
        <p className={styles.help}>
          Par sécurité, toutes vos sessions et inscriptions push seront fermées après la mise à
          jour.
        </p>
        <DashboardButton type="submit" variant="primary" disabled={pending}>
          {pending ? "Mise à jour…" : "Mettre à jour le mot de passe"}
        </DashboardButton>
      </form>
    </div>
  );
}
