"use client";

import { useEffect, useState } from "react";
import styles from "./install-dashboard-app.module.css";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function InstallDashboardApp() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    setIsInstalled(standalone);
    setIsIos(/iPad|iPhone|iPod/.test(navigator.userAgent));

    const capturePrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const markInstalled = () => {
      setIsInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", markInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  };

  return (
    <section className={styles.panel} aria-labelledby="install-dashboard-title">
      <h2 id="install-dashboard-title">Installer l’application</h2>
      {isInstalled ? (
        <p>Cette version mobile est déjà installée sur cet appareil.</p>
      ) : (
        <>
          <p>
            Ouvrez directement Aujourd’hui depuis votre écran d’accueil et activez les alertes
            opérationnelles si vous le souhaitez.
          </p>
          {prompt ? (
            <button className={styles.button} type="button" onClick={install}>
              Installer VenuePilot Staff
            </button>
          ) : null}
          {isIos ? (
            <p>
              Sur iPhone ou iPad, ouvrez le menu Partager puis choisissez « Sur l’écran d’accueil ».
            </p>
          ) : null}
          {!prompt && !isIos ? (
            <p>L’installation est proposée par le navigateur lorsqu’elle est disponible.</p>
          ) : null}
        </>
      )}
    </section>
  );
}
