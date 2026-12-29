"use client";

import { ArrowLeft, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { DashboardButton, Field, InlineAlert } from "@/features/dashboard/core/primitives";
import { StaffApiError, staffApi } from "@/services/staff-api";
import {
  type PasswordResetCredentials,
  passwordResetCredentialsFromLocation,
  pathWithoutPasswordResetCredentials,
} from "./password-reset-link";

export function PasswordResetRequestForm() {
  const [pending, setPending] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(false);
    const data = new FormData(event.currentTarget);
    try {
      await staffApi.requestPasswordReset(String(data.get("email") ?? ""));
      setAccepted(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  if (accepted) {
    return (
      <div className="ds-auth-card ds-auth-card--message">
        <CheckCircle2 aria-hidden="true" size={30} />
        <h2>Consultez votre messagerie</h2>
        <p>
          Si un compte actif correspond à cette adresse, les instructions de récupération ont été
          envoyées.
        </p>
        <Link className="ds-auth-back" href="/dashboard/connexion">
          <ArrowLeft aria-hidden="true" size={17} /> Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <div className="ds-auth-card">
      <header>
        <p className="ds-eyebrow">Récupération</p>
        <h2>Mot de passe oublié</h2>
        <p>Nous enverrons les instructions à l’adresse associée à votre compte.</p>
      </header>
      {error ? (
        <InlineAlert>La demande n’a pas pu être envoyée. Réessayez dans un instant.</InlineAlert>
      ) : null}
      <form className="ds-auth-form" onSubmit={submit}>
        <Field label="Adresse e-mail" htmlFor="recovery-email">
          <input
            className="ds-input"
            id="recovery-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
          />
        </Field>
        <DashboardButton type="submit" variant="primary" disabled={pending}>
          {pending ? "Envoi…" : "Envoyer les instructions"}
        </DashboardButton>
      </form>
      <Link className="ds-auth-back" href="/dashboard/connexion">
        <ArrowLeft aria-hidden="true" size={17} /> Retour à la connexion
      </Link>
    </div>
  );
}

export function PasswordResetForm() {
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<PasswordResetCredentials | null>(null);
  const [linkResolved, setLinkResolved] = useState(false);
  const validLink = credentials !== null;

  useEffect(() => {
    const resolvedCredentials = passwordResetCredentialsFromLocation(
      window.location.search,
      window.location.hash
    );
    if (resolvedCredentials) setCredentials(resolvedCredentials);
    window.history.replaceState(
      null,
      "",
      pathWithoutPasswordResetCredentials(window.location.pathname, window.location.search)
    );
    setLinkResolved(true);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!credentials) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirmation = String(data.get("confirmation") ?? "");
    if (password !== confirmation) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await staffApi.resetPassword(credentials.tokenId, credentials.token, password);
      setComplete(true);
    } catch (caught) {
      setError(
        caught instanceof StaffApiError && caught.code === "RESET_TOKEN_INVALID"
          ? "Ce lien est invalide ou a expiré. Demandez un nouveau lien."
          : "Le mot de passe n’a pas pu être modifié. Réessayez."
      );
    } finally {
      setPending(false);
    }
  }

  if (complete) {
    return (
      <div className="ds-auth-card ds-auth-card--message">
        <CheckCircle2 aria-hidden="true" size={30} />
        <h2>Mot de passe mis à jour</h2>
        <p>Toutes vos anciennes sessions ont été fermées. Vous pouvez maintenant vous connecter.</p>
        <Link className="ds-button ds-button--primary" href="/dashboard/connexion">
          Se connecter
        </Link>
      </div>
    );
  }

  return (
    <div className="ds-auth-card">
      <header>
        <p className="ds-eyebrow">Sécurité</p>
        <h2>Nouveau mot de passe</h2>
        <p>Choisissez au moins 12 caractères difficiles à deviner.</p>
      </header>
      {linkResolved && !validLink ? (
        <InlineAlert>Ce lien de récupération est incomplet ou invalide.</InlineAlert>
      ) : null}
      {error ? <InlineAlert>{error}</InlineAlert> : null}
      {linkResolved && validLink ? (
        <form className="ds-auth-form" onSubmit={submit}>
          <Field label="Nouveau mot de passe" htmlFor="new-password">
            <input
              className="ds-input"
              id="new-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
          </Field>
          <Field label="Confirmer le mot de passe" htmlFor="password-confirmation">
            <input
              className="ds-input"
              id="password-confirmation"
              name="confirmation"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
          </Field>
          <DashboardButton type="submit" variant="primary" disabled={pending}>
            {pending ? "Mise à jour…" : "Mettre à jour"}
          </DashboardButton>
        </form>
      ) : linkResolved ? (
        <Link className="ds-auth-back" href="/dashboard/mot-de-passe-oublie">
          Demander un nouveau lien
        </Link>
      ) : null}
    </div>
  );
}
