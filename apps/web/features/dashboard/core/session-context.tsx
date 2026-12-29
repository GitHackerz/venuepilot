"use client";

import type { StaffPermission } from "@venuepilot/contracts";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { clearDashboardCaches } from "@/features/dashboard/pwa/dashboard-pwa-controller";
import type { StaffUser } from "@/services/staff-api";
import { StaffApiError, staffApi } from "@/services/staff-api";
import { canAny as checkAnyPermission, can as checkPermission } from "./permissions";
import { DashboardButton, InlineAlert, PageSkeleton } from "./primitives";

interface DashboardSessionValue {
  user: StaffUser;
  can: (permission: StaffPermission) => boolean;
  canAny: (permissions: readonly StaffPermission[]) => boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  loggingOut: boolean;
  logoutError: string | null;
  clearLogoutError: () => void;
}

const DashboardSessionContext = createContext<DashboardSessionValue | null>(null);

export function DashboardSessionProvider({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser: StaffUser;
}) {
  const router = useRouter();
  const [user, setUser] = useState<StaffUser | null>(initialUser);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const redirectToSignIn = useCallback(
    (expired = false) => {
      const next = `${window.location.pathname}${window.location.search}`;
      const search = new URLSearchParams({ next });
      if (expired) search.set("reason", "expired");
      router.replace(`/dashboard/connexion?${search}`);
    },
    [router]
  );

  const refresh = useCallback(async () => {
    setError(false);
    try {
      const session = await staffApi.session();
      setUser(session.user);
    } catch (caught) {
      setUser(null);
      if (caught instanceof StaffApiError && caught.status === 401) {
        redirectToSignIn(false);
      } else {
        setError(true);
      }
    } finally {
      setLoading(false);
    }
  }, [redirectToSignIn]);

  useEffect(() => {
    const expire = () => {
      setUser(null);
      redirectToSignIn(true);
    };
    window.addEventListener("venuepilot:staff-session-expired", expire);
    return () => window.removeEventListener("venuepilot:staff-session-expired", expire);
  }, [redirectToSignIn]);

  useEffect(() => {
    const revalidate = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", revalidate);
    window.addEventListener("venuepilot:network-restored", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    return () => {
      window.removeEventListener("focus", revalidate);
      window.removeEventListener("venuepilot:network-restored", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
    };
  }, [refresh]);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    setLogoutError(null);
    let signedOut = false;
    try {
      await staffApi.logout();
      signedOut = true;
    } catch (error) {
      if (error instanceof StaffApiError && error.status === 401) {
        signedOut = true;
      } else {
        setLogoutError(
          "La déconnexion n’a pas pu être confirmée. Vérifiez votre connexion puis réessayez."
        );
      }
    }
    if (signedOut) {
      setUser(null);
      await clearDashboardCaches().catch(() => undefined);
      window.location.replace("/dashboard/connexion");
    }
    setLoggingOut(false);
  }, []);

  const value = useMemo<DashboardSessionValue | null>(() => {
    if (!user) return null;
    return {
      user,
      can: (permission) => checkPermission(user, permission),
      canAny: (permissions) => checkAnyPermission(user, permissions),
      refresh,
      logout,
      loggingOut,
      logoutError,
      clearLogoutError: () => setLogoutError(null),
    };
  }, [loggingOut, logout, logoutError, refresh, user]);

  if (loading) return <PageSkeleton />;
  if (error) {
    return (
      <main className="ds-gate-state" id="dashboard-main">
        <InlineAlert title="Le service d’exploitation ne répond pas">
          <p>Votre session n’a pas pu être vérifiée. Aucune donnée protégée n’est affichée.</p>
          <DashboardButton type="button" variant="primary" onClick={() => void refresh()}>
            Réessayer
          </DashboardButton>
        </InlineAlert>
      </main>
    );
  }
  if (!value) return <PageSkeleton />;

  return (
    <DashboardSessionContext.Provider value={value}>{children}</DashboardSessionContext.Provider>
  );
}

export function useDashboardSession(): DashboardSessionValue {
  const value = useContext(DashboardSessionContext);
  if (!value) throw new Error("useDashboardSession must be used within DashboardSessionProvider");
  return value;
}
