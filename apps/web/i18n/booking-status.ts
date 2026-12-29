import type { BookingStatus, Locale } from "@venuepilot/contracts";

type StatusCopy = { label: string; title: string; description: string };

const statusCopy = {
  fr: {
    PENDING: {
      label: "En attente",
      title: "Votre demande est enregistrée",
      description: "L’équipe VenuePilot doit encore valider cette demande.",
    },
    CONFIRMED: {
      label: "Confirmée",
      title: "Votre réservation est confirmée",
      description: "Votre session est confirmée aux date et heure indiquées.",
    },
    DECLINED: {
      label: "Refusée",
      title: "La demande n’a pas été acceptée",
      description: "Contactez VenuePilot pour choisir une autre session.",
    },
    ARCHIVED: {
      label: "Archivée",
      title: "Cette réservation est archivée",
      description: "Contactez VenuePilot si vous avez besoin d’aide sur ce dossier.",
    },
    CANCELLED: {
      label: "Annulée",
      title: "Cette réservation est annulée",
      description: "Vous pouvez revenir aux disponibilités pour choisir une nouvelle session.",
    },
    CHECKED_IN: {
      label: "Arrivée enregistrée",
      title: "Votre équipe est arrivée",
      description: "Votre session va commencer selon les indications de l’équipe sur place.",
    },
    COMPLETED: {
      label: "Terminée",
      title: "Votre session est terminée",
      description: "Cette réservation est clôturée.",
    },
    NO_SHOW: {
      label: "Absence enregistrée",
      title: "Cette réservation est clôturée",
      description: "Contactez VenuePilot pour toute question sur cette réservation.",
    },
  },
  en: {
    PENDING: {
      label: "Pending",
      title: "Your request is recorded",
      description: "VenuePilot team still needs to validate this request.",
    },
    CONFIRMED: {
      label: "Confirmed",
      title: "Your booking is confirmed",
      description: "Your session is confirmed for the date and time shown.",
    },
    DECLINED: {
      label: "Declined",
      title: "The request was not accepted",
      description: "Contact VenuePilot to choose another session.",
    },
    ARCHIVED: {
      label: "Archived",
      title: "This booking is archived",
      description: "Contact VenuePilot if you need help with this booking.",
    },
    CANCELLED: {
      label: "Cancelled",
      title: "This booking is cancelled",
      description: "Return to availability to choose a new session.",
    },
    CHECKED_IN: {
      label: "Checked in",
      title: "Your team has arrived",
      description: "Your session will begin according to the on-site team’s instructions.",
    },
    COMPLETED: {
      label: "Completed",
      title: "Your session is complete",
      description: "This booking is closed.",
    },
    NO_SHOW: {
      label: "No-show",
      title: "This booking is closed",
      description: "Contact VenuePilot with any questions about this booking.",
    },
  },
  ar: {
    PENDING: {
      label: "قيد الانتظار",
      title: "تم تسجيل طلبكم",
      description: "ما زال طلبكم بحاجة إلى اعتماد فريق VenuePilot.",
    },
    CONFIRMED: {
      label: "مؤكد",
      title: "تم تأكيد حجزكم",
      description: "جلستكم مؤكدة في التاريخ والوقت الموضحين.",
    },
    DECLINED: {
      label: "مرفوض",
      title: "لم يُقبل الطلب",
      description: "تواصلوا مع VenuePilot لاختيار جلسة أخرى.",
    },
    ARCHIVED: {
      label: "مؤرشف",
      title: "تمت أرشفة هذا الحجز",
      description: "تواصلوا مع VenuePilot إذا احتجتم إلى المساعدة بشأن هذا الحجز.",
    },
    CANCELLED: {
      label: "ملغى",
      title: "تم إلغاء هذا الحجز",
      description: "يمكنكم العودة إلى المواعيد لاختيار جلسة جديدة.",
    },
    CHECKED_IN: {
      label: "تم تسجيل الوصول",
      title: "وصل فريقكم",
      description: "ستبدأ جلستكم وفق تعليمات الفريق في الموقع.",
    },
    COMPLETED: {
      label: "مكتمل",
      title: "انتهت جلستكم",
      description: "تم إغلاق هذا الحجز.",
    },
    NO_SHOW: {
      label: "عدم حضور",
      title: "تم إغلاق هذا الحجز",
      description: "تواصلوا مع VenuePilot لأي سؤال حول هذا الحجز.",
    },
  },
} satisfies Record<Locale, Record<BookingStatus, StatusCopy>>;

export function bookingStatusCopy(locale: Locale, status: BookingStatus): StatusCopy {
  return statusCopy[locale][status];
}
