import type { BookingStatus } from "@venuepilot/contracts";

export type BookingTone = "neutral" | "success" | "warning" | "danger" | "info";

const labels: Record<BookingStatus, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  DECLINED: "Refusée",
  ARCHIVED: "Archivée",
  CANCELLED: "Annulée",
  CHECKED_IN: "Client arrivé",
  COMPLETED: "Terminée",
  NO_SHOW: "Absent",
};

const tones: Record<BookingStatus, BookingTone> = {
  PENDING: "warning",
  CONFIRMED: "success",
  DECLINED: "danger",
  ARCHIVED: "neutral",
  CANCELLED: "neutral",
  CHECKED_IN: "info",
  COMPLETED: "success",
  NO_SHOW: "danger",
};

const actionLabels: Record<BookingStatus, string> = {
  PENDING: "Remettre en attente",
  CONFIRMED: "Confirmer",
  DECLINED: "Refuser",
  ARCHIVED: "Archiver",
  CANCELLED: "Annuler",
  CHECKED_IN: "Marquer comme arrivé",
  COMPLETED: "Terminer la session",
  NO_SHOW: "Marquer absent",
};

export function bookingStatusLabel(status: BookingStatus): string {
  return labels[status];
}

export function bookingStatusTone(status: BookingStatus): BookingTone {
  return tones[status];
}

export function bookingActionLabel(status: BookingStatus): string {
  return actionLabels[status];
}

export function isDestructiveBookingTransition(status: BookingStatus): boolean {
  return ["DECLINED", "ARCHIVED", "CANCELLED", "NO_SHOW"].includes(status);
}
