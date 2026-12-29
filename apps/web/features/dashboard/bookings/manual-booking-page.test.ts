import { describe, expect, it } from "vitest";
import { StaffApiError } from "@/services/staff-api";
import { manualBookingError } from "./manual-booking-error";

describe("manual booking errors", () => {
  it("explains authoritative slot and daily-limit conflicts", () => {
    expect(manualBookingError(new StaffApiError(409, "SLOT_UNAVAILABLE", "raw"))).toContain(
      "créneau"
    );
    expect(manualBookingError(new StaffApiError(409, "CUSTOMER_DAILY_LIMIT", "raw"))).toContain(
      "déjà"
    );
  });

  it("does not expose raw server errors", () => {
    expect(manualBookingError(new Error("database password leaked"))).not.toContain("database");
  });
});
