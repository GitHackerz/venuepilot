import type { StaffPermission } from "@venuepilot/contracts";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  BookOpenCheck,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDollarSign,
  ContactRound,
  History,
  House,
  PlugZap,
  Settings,
  UsersRound,
} from "lucide-react";

export interface DashboardNavItem {
  href: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  permissions: readonly StaffPermission[];
  exact?: boolean;
}

export const operationsNavigation: DashboardNavItem[] = [
  {
    href: "/dashboard",
    label: "Aujourd’hui",
    shortLabel: "Aujourd’hui",
    icon: House,
    permissions: ["dashboard:read"],
    exact: true,
  },
  {
    href: "/dashboard/bookings",
    label: "Réservations",
    shortLabel: "Réservations",
    icon: BookOpenCheck,
    permissions: ["booking:read"],
  },
  {
    href: "/dashboard/schedule",
    label: "Planning",
    shortLabel: "Planning",
    icon: CalendarDays,
    permissions: ["schedule:read", "schedule:write"],
  },
  {
    href: "/dashboard/rooms",
    label: "Salles",
    icon: Building2,
    permissions: ["catalogue:read", "catalogue:write"],
  },
  {
    href: "/dashboard/customers",
    label: "Clients",
    icon: ContactRound,
    permissions: ["customer:read"],
  },
  {
    href: "/dashboard/team-building",
    label: "Team Building",
    icon: UsersRound,
    permissions: ["team-building:read", "team-building:write"],
  },
  {
    href: "/dashboard/notifications",
    label: "Alertes",
    shortLabel: "Alertes",
    icon: Bell,
    permissions: ["notifications:read"],
  },
];

export const managementNavigation: DashboardNavItem[] = [
  {
    href: "/dashboard/pricing",
    label: "Tarification",
    icon: CircleDollarSign,
    permissions: ["pricing:read", "pricing:write"],
  },
  {
    href: "/dashboard/reports",
    label: "Rapports",
    icon: ChartNoAxesCombined,
    permissions: ["reports:read"],
  },
  {
    href: "/dashboard/staff",
    label: "Équipe & accès",
    icon: UsersRound,
    permissions: ["staff:read", "staff:write"],
  },
  {
    href: "/dashboard/integrations",
    label: "Intégrations",
    icon: PlugZap,
    permissions: ["integrations:read"],
  },
  {
    href: "/dashboard/audit",
    label: "Journal d’audit",
    icon: History,
    permissions: ["audit:read"],
  },
  {
    href: "/dashboard/settings",
    label: "Paramètres",
    icon: Settings,
    permissions: ["settings:read", "settings:write"],
  },
];

export const mobilePrimaryNavigation = operationsNavigation.filter((item) =>
  ["/dashboard", "/dashboard/bookings", "/dashboard/schedule", "/dashboard/notifications"].includes(
    item.href
  )
);

export const allDashboardNavigation = [...operationsNavigation, ...managementNavigation];

export function isActiveDashboardPath(pathname: string, item: DashboardNavItem): boolean {
  return item.exact ? pathname === item.href : pathname.startsWith(item.href);
}

export function pageLabelForPath(pathname: string): string {
  if (pathname === "/dashboard/bookings/new") return "Nouvelle réservation";
  if (pathname === "/dashboard/profile") return "Mon profil";
  if (/^\/dashboard\/bookings\/[^/]+/.test(pathname)) return "Détail de la réservation";
  const match = allDashboardNavigation.find((item) => isActiveDashboardPath(pathname, item));
  return match?.label ?? "VenuePilot Staff";
}
