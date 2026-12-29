import type { StaffUser } from "@venuepilot/contracts";
import { staffSessionSchema } from "@venuepilot/contracts";
import { cookies } from "next/headers";
import { cache } from "react";

export function staffApiEndpoint(
  path: string,
  apiBaseUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000"
): string {
  const apiOrigin = apiBaseUrl.replace(/\/+$/, "").replace(/\/v1$/, "");
  return `${apiOrigin}/v1/${path.replace(/^\/+/, "")}`;
}

export class StaffSessionVerificationError extends Error {
  constructor(readonly kind: "unauthorized" | "unavailable") {
    super(
      kind === "unauthorized"
        ? "Staff session is not valid."
        : "Staff session could not be verified."
    );
    this.name = "StaffSessionVerificationError";
  }
}

export async function verifyStaffSessionWithCookie(
  cookieHeader: string,
  request: typeof fetch = fetch
): Promise<StaffUser> {
  let response: Response;
  try {
    response = await request(staffApiEndpoint("staff/auth/session"), {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Cookie: cookieHeader,
      },
    });
  } catch {
    throw new StaffSessionVerificationError("unavailable");
  }

  if (response.status === 401) throw new StaffSessionVerificationError("unauthorized");
  if (!response.ok) throw new StaffSessionVerificationError("unavailable");

  const parsed = staffSessionSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new StaffSessionVerificationError("unavailable");
  return parsed.data.user;
}

export const getServerStaffSession = cache(async (): Promise<StaffUser> => {
  const cookieHeader = (await cookies()).toString();
  if (!cookieHeader) throw new StaffSessionVerificationError("unauthorized");
  return verifyStaffSessionWithCookie(cookieHeader);
});
