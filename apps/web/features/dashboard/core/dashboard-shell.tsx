"use client";

import { Bell, ChevronDown, LogOut, Menu, Plus, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { DashboardPwaController } from "@/features/dashboard/pwa/dashboard-pwa-controller";
import type { DashboardNavItem } from "./navigation";
import {
  isActiveDashboardPath,
  managementNavigation,
  mobilePrimaryNavigation,
  operationsNavigation,
  pageLabelForPath,
} from "./navigation";
import { buttonClass } from "./primitives";
import { useDashboardSession } from "./session-context";
import { Sheet } from "./sheet";

function NavigationLink({ item, onNavigate }: { item: DashboardNavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const Icon = item.icon;
  const active = isActiveDashboardPath(pathname, item);
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} onClick={onNavigate}>
      <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
      <span>{item.label}</span>
    </Link>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, can, canAny, logout, loggingOut, logoutError, clearLogoutError } =
    useDashboardSession();
  const [moreOpen, setMoreOpen] = useState(false);
  const visibleOperations = useMemo(
    () => operationsNavigation.filter((item) => canAny(item.permissions)),
    [canAny]
  );
  const visibleManagement = useMemo(
    () => managementNavigation.filter((item) => canAny(item.permissions)),
    [canAny]
  );
  const visibleMobile = useMemo(
    () => mobilePrimaryNavigation.filter((item) => canAny(item.permissions)),
    [canAny]
  );
  const moreItems = useMemo(
    () =>
      visibleOperations.filter((item) => !visibleMobile.includes(item)).concat(visibleManagement),
    [visibleManagement, visibleMobile, visibleOperations]
  );

  return (
    <div className="ds-app">
      <a className="ds-skip-link" href="#dashboard-main">
        Aller au contenu
      </a>
      <aside className="ds-sidebar">
        <Link
          className="ds-sidebar__brand"
          href="/dashboard"
          aria-label="VenuePilot Staff — Aujourd’hui"
        >
          <strong className="ds-sidebar__wordmark">VenuePilot</strong>
          <span>Staff</span>
        </Link>
        <nav className="ds-sidebar__nav" aria-label="Navigation principale">
          <p className="ds-nav-label">Opérations</p>
          {visibleOperations.map((item) => (
            <NavigationLink item={item} key={item.href} />
          ))}
          {visibleManagement.length ? (
            <details
              className="ds-nav-group"
              open={visibleManagement.some((item) => isActiveDashboardPath(pathname, item))}
            >
              <summary>
                <span>Gestion</span>
                <ChevronDown aria-hidden="true" size={17} />
              </summary>
              <div>
                {visibleManagement.map((item) => (
                  <NavigationLink item={item} key={item.href} />
                ))}
              </div>
            </details>
          ) : null}
        </nav>
        <p className="ds-sidebar__venue">
          {user.roles.map((role) => role.name).join(" · ") || "Compte staff"}
        </p>
      </aside>

      <div className="ds-workspace">
        <header className="ds-topbar">
          <div className="ds-topbar__context">
            <span className="ds-topbar__mark" aria-hidden="true" />
            <span>{pageLabelForPath(pathname)}</span>
          </div>
          <div className="ds-topbar__actions">
            {can("booking:write") ? (
              <Link
                className={`${buttonClass("primary", true)} ds-topbar__new`}
                href="/dashboard/bookings/new"
                aria-label="Nouvelle réservation"
              >
                <Plus aria-hidden="true" size={17} />
                <span>Nouvelle réservation</span>
              </Link>
            ) : null}
            {can("notifications:read") ? (
              <Link
                className="ds-icon-button"
                href="/dashboard/notifications"
                aria-label="Ouvrir les alertes"
              >
                <Bell aria-hidden="true" size={20} />
              </Link>
            ) : null}
            <details className="ds-profile-menu">
              <summary aria-label={`Menu de ${user.fullName}`}>
                <span className="ds-avatar" aria-hidden="true">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
                <span className="ds-profile-menu__name">{user.fullName}</span>
                <ChevronDown aria-hidden="true" size={16} />
              </summary>
              <div className="ds-profile-menu__panel">
                <p>
                  <strong>{user.fullName}</strong>
                  <span>{user.email}</span>
                </p>
                <Link href="/dashboard/profile">
                  <UserRound aria-hidden="true" size={17} /> Mon profil
                </Link>
                <button type="button" onClick={() => void logout()} disabled={loggingOut}>
                  <LogOut aria-hidden="true" size={17} />
                  {loggingOut ? "Déconnexion…" : "Se déconnecter"}
                </button>
              </div>
            </details>
          </div>
        </header>
        <main className="ds-main" id="dashboard-main" tabIndex={-1}>
          {logoutError ? (
            <div className="ds-session-banner" role="alert">
              <span>{logoutError}</span>
              <button type="button" onClick={clearLogoutError}>
                Fermer
              </button>
            </div>
          ) : null}
          {children}
        </main>
      </div>

      <nav className="ds-bottom-nav" aria-label="Navigation mobile">
        {visibleMobile.map((item) => {
          const Icon = item.icon;
          const active = isActiveDashboardPath(pathname, item);
          return (
            <Link href={item.href} key={item.href} aria-current={active ? "page" : undefined}>
              <Icon aria-hidden="true" size={21} strokeWidth={1.8} />
              <span>{item.shortLabel ?? item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        >
          <Menu aria-hidden="true" size={21} />
          <span>Plus</span>
        </button>
      </nav>

      <Sheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Plus"
        description="Accédez aux outils disponibles pour votre compte."
      >
        <nav className="ds-more-nav" aria-label="Autres sections">
          {moreItems.map((item) => (
            <NavigationLink item={item} key={item.href} onNavigate={() => setMoreOpen(false)} />
          ))}
          <Link
            href="/dashboard/profile"
            aria-current={pathname === "/dashboard/profile" ? "page" : undefined}
            onClick={() => setMoreOpen(false)}
          >
            <UserRound aria-hidden="true" size={19} />
            <span>Mon profil</span>
          </Link>
        </nav>
        <div className="ds-more-account">
          <span>{user.fullName}</span>
          <button type="button" onClick={() => void logout()} disabled={loggingOut}>
            <LogOut aria-hidden="true" size={18} />
            {loggingOut ? "Déconnexion…" : "Se déconnecter"}
          </button>
        </div>
      </Sheet>
      <DashboardPwaController />
    </div>
  );
}
