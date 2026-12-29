import type { Metadata } from "next";
import { BookingDetailPage } from "@/features/dashboard/bookings/booking-detail-page";

export const metadata: Metadata = { title: "Détail de la réservation" };

export default async function DashboardBookingDetailRoute({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  return <BookingDetailPage reference={reference} />;
}
