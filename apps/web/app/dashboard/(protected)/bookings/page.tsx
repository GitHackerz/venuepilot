import type { Metadata } from "next";
import { BookingsPage } from "@/features/dashboard/bookings/bookings-page";

export const metadata: Metadata = { title: "Réservations" };

export default function DashboardBookingsRoute() {
  return <BookingsPage />;
}
