import type { Metadata } from "next";
import { PasswordResetForm } from "@/features/dashboard/auth/recovery-forms";

export const metadata: Metadata = { title: "Réinitialiser le mot de passe" };

export default function ResetPasswordPage() {
  return <PasswordResetForm />;
}
