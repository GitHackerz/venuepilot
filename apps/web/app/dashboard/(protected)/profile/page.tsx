import type { Metadata } from "next";
import { ProfilePage } from "@/features/dashboard/profile/profile-page";

export const metadata: Metadata = { title: "Mon profil" };

export default function Page() {
  return <ProfilePage />;
}
