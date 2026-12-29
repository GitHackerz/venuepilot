import type { Metadata } from "next";
import { SignInForm } from "@/features/dashboard/auth/sign-in-form";
import { safeDashboardDestination } from "@/features/dashboard/core/permissions";

export const metadata: Metadata = { title: "Connexion" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const query = await searchParams;
  return (
    <SignInForm
      destination={safeDashboardDestination(query.next ?? null)}
      expired={query.reason === "expired"}
      passwordChanged={query.reason === "password-changed"}
    />
  );
}
