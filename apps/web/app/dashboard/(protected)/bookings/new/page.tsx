import type { Metadata } from "next";
import { ManualBookingPage } from "@/features/dashboard/bookings/manual-booking-page";

export const metadata: Metadata = { title: "Nouvelle réservation" };

export default function DashboardManualBookingRoute() {
  return <ManualBookingPage />;
}
