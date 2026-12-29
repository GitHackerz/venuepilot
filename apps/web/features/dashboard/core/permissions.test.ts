import { describe, expect, it } from "vitest";
import { can, canAny, safeDashboardDestination } from "./permissions";

const user = { permissions: ["booking:read", "booking:write"] as const };

describe("dashboard permissions", () => {
  it("uses API capabilities instead of role names", () => {
    expect(can(user, "booking:write")).toBe(true);
    expect(can(user, "staff:write")).toBe(false);
    expect(canAny(user, ["audit:read", "booking:read"])).toBe(true);
  });

  it("only accepts local dashboard redirect targets", () => {
    expect(safeDashboardDestination("/dashboard/bookings?status=PENDING")).toBe(
      "/dashboard/bookings?status=PENDING"
    );
    expect(safeDashboardDestination("https://example.com")).toBe("/dashboard");
    expect(safeDashboardDestination("//example.com/dashboard")).toBe("/dashboard");
    expect(safeDashboardDestination("/dashboard-evil")).toBe("/dashboard");
    expect(safeDashboardDestination("/dashboard/bookings#today")).toBe("/dashboard/bookings#today");
  });
});
