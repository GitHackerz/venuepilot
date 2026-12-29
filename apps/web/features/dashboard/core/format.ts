import type { BookingStatus, Money } from "@venuepilot/contracts";

export const DASHBOARD_TIMEZONE = "Africa/Tunis";

export const bookingStatusLabels: Record<BookingStatus, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  DECLINED: "Refusée",
  ARCHIVED: "Archivée",
  CANCELLED: "Annulée",
  CHECKED_IN: "Arrivée",
  COMPLETED: "Terminée",
  NO_SHOW: "Absent",
};

export function statusTone(status: BookingStatus): "neutral" | "warning" | "success" | "danger" {
  if (status === "PENDING") return "warning";
  if (status === "CONFIRMED" || status === "CHECKED_IN" || status === "COMPLETED") {
    return "success";
  }
  if (status === "DECLINED" || status === "CANCELLED" || status === "NO_SHOW") {
    return "danger";
  }
  return "neutral";
}

export function formatDashboardDate(value: string | Date, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("fr-TN", {
    timeZone: DASHBOARD_TIMEZONE,
    ...options,
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatDashboardTime(value: string): string {
  return formatDashboardDate(value, { hour: "2-digit", minute: "2-digit" });
}

export function formatOperationalDate(value: string | Date): string {
  return formatDashboardDate(value, { weekday: "long", day: "numeric", month: "long" });
}

export function formatDashboardMoney(money: Money): string {
  return new Intl.NumberFormat("fr-TN", {
    style: "currency",
    currency: money.currency,
    currencyDisplay: "code",
    minimumFractionDigits: money.amount % 1000 === 0 ? 0 : 3,
    maximumFractionDigits: 3,
  }).format(money.amount / 1000);
}
