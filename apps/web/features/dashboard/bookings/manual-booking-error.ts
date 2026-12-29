import { StaffApiError } from "@/services/staff-api";

export function manualBookingError(error: unknown): string {
  if (error instanceof StaffApiError) {
    if (error.code === "SLOT_UNAVAILABLE") {
      return "Ce créneau vient de devenir indisponible. Choisissez un autre horaire.";
    }
    if (error.code === "CUSTOMER_DAILY_LIMIT") {
      return "Ce client possède déjà une réservation active pour cette journée.";
    }
    if (error.code === "INVALID_PHONE") {
      return "Saisissez un numéro de téléphone valide entre 8 et 15 chiffres.";
    }
    if (error.status === 422) {
      return "Certaines informations ne sont pas valides. Vérifiez le formulaire.";
    }
    if (error.status === 403) {
      return "Votre compte ne permet plus de créer une réservation.";
    }
    if (error.status === 0) return error.message;
  }
  return "La réservation n’a pas pu être créée. Vérifiez votre connexion puis réessayez.";
}
