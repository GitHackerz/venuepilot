import { describe, expect, it } from "vitest";
import {
  bookingActionLabel,
  bookingStatusLabel,
  bookingStatusTone,
  isDestructiveBookingTransition,
} from "./booking-presenter";

describe("staff booking presentation", () => {
  it("provides a visible French label and tone for every backend status", () => {
    const statuses = [
      "PENDING",
      "CONFIRMED",
      "DECLINED",
      "ARCHIVED",
      "CANCELLED",
      "CHECKED_IN",
      "COMPLETED",
      "NO_SHOW",
    ] as const;

    for (const status of statuses) {
      expect(bookingStatusLabel(status)).not.toBe(status);
      expect(bookingStatusTone(status)).toMatch(/^(neutral|success|warning|danger|info)$/);
      expect(bookingActionLabel(status).length).toBeGreaterThan(3);
    }
  });

  it("marks capacity-releasing and archival actions as destructive", () => {
    expect(isDestructiveBookingTransition("DECLINED")).toBe(true);
    expect(isDestructiveBookingTransition("ARCHIVED")).toBe(true);
    expect(isDestructiveBookingTransition("CANCELLED")).toBe(true);
    expect(isDestructiveBookingTransition("NO_SHOW")).toBe(true);
    expect(isDestructiveBookingTransition("CONFIRMED")).toBe(false);
    expect(isDestructiveBookingTransition("CHECKED_IN")).toBe(false);
  });
});
