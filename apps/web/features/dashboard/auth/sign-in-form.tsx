"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { safeDashboardDestination } from "@/features/dashboard/core/permissions";
import { DashboardButton, Field, InlineAlert } from "@/features/dashboard/core/primitives";
import { StaffApiError, staffApi } from "@/services/staff-api";

function loginErrorMessage(error: unknown): string {
  if (error instanceof StaffApiError) {
    if (error.code === "INVALID_CREDENTIALS" || error.status === 401) {
      return "Adresse e-mail ou mot de passe incorrect.";
    }
    if (error.status === 429) return "Trop de tentatives. Patientez une minute avant de réessayer.";
  }
  return "Connexion impossible pour le moment. Vérifiez votre réseau puis réessayez.";
}

export function SignInForm({
  destination,
  expired,
  passwordChanged,
}: {
  destination: string;
  expired: boolean;
  passwordChanged: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    try {
      await staffApi.login(String(data.get("email") ?? ""), String(data.get("password") ?? ""));
      window.location.assign(safeDashboardDestination(destination));
    } catch (caught) {
      setError(loginErrorMessage(caught));
      setPending(false);
    }
  }

  return (
    <div className="ds-auth-card">
      <header>
        <p className="ds-eyebrow">Accès équipe</p>
        <h2>Bienvenue</h2>
        <p>Connectez-vous avec votre compte staff VenuePilot.</p>
      </header>
      {expired ? (
        <InlineAlert tone="warning" title="Votre session a expiré">
          Reconnectez-vous pour reprendre votre travail en toute sécurité.
        </InlineAlert>
      ) : null}
      {passwordChanged ? (
        <InlineAlert tone="success" title="Mot de passe mis à jour">
          Toutes les sessions ont été fermées. Reconnectez-vous avec votre nouveau mot de passe.
        </InlineAlert>
      ) : null}
      {error ? <InlineAlert>{error}</InlineAlert> : null}
      <form className="ds-auth-form" method="post" onSubmit={submit} noValidate>
        <Field label="Adresse e-mail" htmlFor="email">
          <input
            className="ds-input"
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            required
          />
        </Field>
        <Field label="Mot de passe" htmlFor="password">
          <div className="ds-password-field">
            <input
              className="ds-input"
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              minLength={12}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" size={19} />
              ) : (
                <Eye aria-hidden="true" size={19} />
              )}
            </button>
          </div>
        </Field>
        <div className="ds-auth-form__aside">
          <Link href="/dashboard/mot-de-passe-oublie">Mot de passe oublié ?</Link>
        </div>
        <DashboardButton type="submit" variant="primary" disabled={pending || !hydrated}>
          {pending ? "Connexion…" : "Se connecter"}
          {!pending ? <ArrowRight aria-hidden="true" size={18} /> : null}
        </DashboardButton>
      </form>
      <p className="ds-auth-footnote">Accès réservé au personnel autorisé.</p>
    </div>
  );
}
