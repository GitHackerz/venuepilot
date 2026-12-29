import { describe, expect, it, vi } from "vitest";
import { staffApiEndpoint, verifyStaffSessionWithCookie } from "./server-session";

const user = {
  id: "staff-1",
  fullName: "Réception Test",
  email: "reception@example.com",
  roles: [{ key: "reception", name: "Réception" }],
  permissions: ["dashboard:read", "booking:read"] as const,
};

describe("server dashboard session verification", () => {
  it.each([
    "http://127.0.0.1:4000",
    "http://127.0.0.1:4000/",
    "http://127.0.0.1:4000/v1",
    "http://127.0.0.1:4000/v1/",
  ])("normalizes API base %s to the versioned session endpoint", (baseUrl) => {
    expect(staffApiEndpoint("staff/auth/session", baseUrl)).toBe(
      "http://127.0.0.1:4000/v1/staff/auth/session"
    );
  });

  it("forwards the HttpOnly cookie and disables caching", async () => {
    const request = vi.fn<typeof fetch>(async () => Response.json({ user }));

    await expect(
      verifyStaffSessionWithCookie("venuepilot_session=opaque", request as typeof fetch)
    ).resolves.toEqual(user);
    expect(request).toHaveBeenCalledOnce();
    const [url, init] = request.mock.calls[0] ?? [];
    expect(String(url)).toContain("/v1/staff/auth/session");
    expect(init).toMatchObject({
      cache: "no-store",
      headers: { Accept: "application/json", Cookie: "venuepilot_session=opaque" },
    });
  });

  it("classifies an expired or revoked session as unauthorized", async () => {
    const request = vi.fn(async () => new Response(null, { status: 401 }));

    await expect(
      verifyStaffSessionWithCookie("venuepilot_session=expired", request as typeof fetch)
    ).rejects.toMatchObject({ kind: "unauthorized" });
  });

  it("rejects malformed API responses instead of rendering protected UI", async () => {
    const request = vi.fn(async () => Response.json({ permissions: ["staff:write"] }));

    await expect(
      verifyStaffSessionWithCookie("venuepilot_session=opaque", request as typeof fetch)
    ).rejects.toMatchObject({ kind: "unavailable" });
  });
});
