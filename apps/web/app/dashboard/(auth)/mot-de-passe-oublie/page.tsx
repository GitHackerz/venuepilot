import type { Metadata } from "next";
import { PasswordResetRequestForm } from "@/features/dashboard/auth/recovery-forms";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPasswordPage() {
  return <PasswordResetRequestForm />;
}
