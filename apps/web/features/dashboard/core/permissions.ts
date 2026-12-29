import type { StaffPermission } from "@venuepilot/contracts";

interface PermissionSubject {
  permissions: readonly StaffPermission[];
}

export function can(user: PermissionSubject | null, permission: StaffPermission): boolean {
  return Boolean(user?.permissions.includes(permission));
}

export function canAny(
  user: PermissionSubject | null,
  permissions: readonly StaffPermission[]
): boolean {
  return permissions.length === 0 || permissions.some((permission) => can(user, permission));
}

export function permissionsSet(user: PermissionSubject | null): ReadonlySet<StaffPermission> {
  return new Set(user?.permissions ?? []);
}

export function safeDashboardDestination(value: string | null): string {
  if (!value) return "/dashboard";
  try {
    const base = new URL("https://dashboard.invalid");
    const target = new URL(value, base);
    const dashboardPath =
      target.pathname === "/dashboard" || target.pathname.startsWith("/dashboard/");
    if (target.origin !== base.origin || !dashboardPath) return "/dashboard";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/dashboard";
  }
}
