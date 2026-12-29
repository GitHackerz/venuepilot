import type { Metadata } from "next";
import { TodayPage } from "@/features/dashboard/today/today-page";

export const metadata: Metadata = { title: "Aujourd’hui" };

export default function DashboardTodayRoute() {
  return <TodayPage />;
}
