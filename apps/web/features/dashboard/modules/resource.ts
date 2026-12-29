"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { StaffApiError, staffRequest } from "@/services/staff-api";

export interface ResourceState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  refresh: () => void;
}

interface ResourceOptions {
  refreshOnFocus?: boolean;
}

export function operationalError(error: unknown): string {
  if (error instanceof StaffApiError) {
    if (error.status === 403) return "Vous n’avez plus accès à cette opération.";
    if (error.status === 404) return "Cette ressource n’existe plus ou n’est pas disponible.";
    if (error.status === 409) return "Les données ont changé. Actualisez avant de réessayer.";
    if (error.status === 0) return error.message;
    return error.message;
  }
  return "Le service d’exploitation ne répond pas. Vérifiez votre connexion puis réessayez.";
}

export function useStaffResource<T>(
  path: string | null,
  schema: z.ZodType<T>,
  { refreshOnFocus = false }: ResourceOptions = {}
): ResourceState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [revision, setRevision] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: revision intentionally invalidates the request.
  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void staffRequest(path, schema, { signal: controller.signal })
      .then((value) => setData(value))
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        setError(operationalError(caught));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [path, revision, schema]);

  useEffect(() => {
    if (!path) return;

    const refreshFromNetwork = () => setRevision((value) => value + 1);
    const refreshFromFocus = () => {
      if (document.visibilityState === "visible") refreshFromNetwork();
    };

    window.addEventListener("venuepilot:network-restored", refreshFromNetwork);
    if (refreshOnFocus) {
      window.addEventListener("focus", refreshFromFocus);
      document.addEventListener("visibilitychange", refreshFromFocus);
    }

    return () => {
      window.removeEventListener("venuepilot:network-restored", refreshFromNetwork);
      window.removeEventListener("focus", refreshFromFocus);
      document.removeEventListener("visibilitychange", refreshFromFocus);
    };
  }, [path, refreshOnFocus]);

  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  return { data, error, loading, refresh };
}

export async function staffMutation(
  path: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown
): Promise<unknown> {
  return staffRequest(path, z.unknown(), {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export function queryString(values: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

export function localBusinessDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Tunis",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function moveDate(value: string, days: number): string {
  const date = new Date(`${value}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("fr-TN", {
    timeZone: "Africa/Tunis",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options,
  }).format(new Date(value));
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat("fr-TN", {
    timeZone: "Africa/Tunis",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat("fr-TN").format(value);
}

export function formatMoney(amount: number, currency = "TND"): string {
  return new Intl.NumberFormat("fr-TN", {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: amount % 1000 === 0 ? 0 : 3,
    maximumFractionDigits: 3,
  }).format(amount / 1000);
}
