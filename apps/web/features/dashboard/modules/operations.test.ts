import type { PriceTier } from "@venuepilot/contracts";
import { describe, expect, it } from "vitest";
import { priceVersionTiers, safeNotificationActionPath } from "./operations";

describe("dashboard operation presentation", () => {
  it("only accepts same-dashboard notification actions", () => {
    expect(safeNotificationActionPath("/dashboard/bookings/BK-10")).toBe(
      "/dashboard/bookings/BK-10"
    );
    expect(safeNotificationActionPath("https://example.com")).toBeNull();
    expect(safeNotificationActionPath("//example.com/dashboard")).toBeNull();
    expect(safeNotificationActionPath("/dashboard-copy")).toBeNull();
    expect(safeNotificationActionPath("/fr")).toBeNull();
  });

  it("versions amounts while preserving server-provided tier boundaries and currency", () => {
    const tiers: PriceTier[] = [
      {
        id: "tier-2",
        minPlayers: 2,
        maxPlayers: 2,
        pricePerPlayer: { currency: "TND", amount: 40_000 },
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
      {
        id: "tier-4",
        minPlayers: 4,
        maxPlayers: null,
        pricePerPlayer: { currency: "TND", amount: 30_000 },
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
    ];

    expect(priceVersionTiers(tiers, (id) => (id === "tier-2" ? "42.500" : "31"))).toEqual([
      { minPlayers: 2, maxPlayers: 2, unitAmount: 42_500, currency: "TND" },
      { minPlayers: 4, maxPlayers: null, unitAmount: 31_000, currency: "TND" },
    ]);
  });
});
