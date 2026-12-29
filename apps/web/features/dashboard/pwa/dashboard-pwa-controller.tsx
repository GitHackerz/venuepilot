"use client";

import { useEffect, useState } from "react";
import styles from "./dashboard-pwa-controller.module.css";

export function DashboardPwaController() {
  const [online, setOnline] = useState(true);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    setOnline(navigator.onLine);
    const handleOnline = () => {
      setOnline(true);
      window.dispatchEvent(new CustomEvent("venuepilot:network-restored"));
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    let controlled = Boolean(navigator.serviceWorker?.controller);
    let refreshing = false;
    const handleControllerChange = () => {
      if (!controlled) {
        controlled = true;
        return;
      }
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker?.addEventListener("controllerchange", handleControllerChange);

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/dashboard/sw.js", { scope: "/dashboard", updateViaCache: "none" })
        .then((nextRegistration) => {
          nextRegistration.active?.postMessage({ type: "PRIME_SAFE_CACHES" });
          if (nextRegistration.waiting) setWaitingWorker(nextRegistration.waiting);
          nextRegistration.addEventListener("updatefound", () => {
            const installing = nextRegistration.installing;
            installing?.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                setWaitingWorker(nextRegistration.waiting);
              }
            });
          });
        })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      navigator.serviceWorker?.removeEventListener("controllerchange", handleControllerChange);
    };
  }, []);

  return (
    <>
      {!online ? (
        <div className={styles.connection} role="status" aria-live="polite">
          Hors connexion — les modifications sont temporairement indisponibles.
        </div>
      ) : null}
      {waitingWorker ? (
        <div className={styles.update} role="status">
          <span>
            Une mise à jour est disponible. Enregistrez vos modifications avant de l’appliquer.
          </span>
          <button type="button" onClick={() => waitingWorker.postMessage({ type: "SKIP_WAITING" })}>
            Actualiser
          </button>
        </div>
      ) : null}
    </>
  );
}

export async function clearDashboardCaches(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration("/dashboard/");
  registration?.active?.postMessage({ type: "CLEAR_SAFE_CACHES" });
}
