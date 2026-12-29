import type { StaffUser } from "@venuepilot/contracts";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/features/dashboard/core/dashboard-shell";
import {
  getServerStaffSession,
  StaffSessionVerificationError,
} from "@/features/dashboard/core/server-session";
import { DashboardSessionProvider } from "@/features/dashboard/core/session-context";

export const dynamic = "force-dynamic";

export default async function ProtectedDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user: StaffUser;
  try {
    user = await getServerStaffSession();
  } catch (error) {
    if (error instanceof StaffSessionVerificationError && error.kind === "unauthorized") {
      redirect("/dashboard/connexion?reason=expired");
    }
    throw error;
  }

  return (
    <DashboardSessionProvider initialUser={user}>
      <DashboardShell>{children}</DashboardShell>
    </DashboardSessionProvider>
  );
}
