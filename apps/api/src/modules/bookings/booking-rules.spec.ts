import { BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { ALLOWED_TRANSITIONS, createBookingReference } from "./bookings.service";

describe("booking status transitions", () => {
  it("allows the operational happy path", () => {
    expect(ALLOWED_TRANSITIONS.PENDING).toContain(BookingStatus.CONFIRMED);
    expect(ALLOWED_TRANSITIONS.CONFIRMED).toContain(BookingStatus.CHECKED_IN);
    expect(ALLOWED_TRANSITIONS.CHECKED_IN).toContain(BookingStatus.COMPLETED);
  });

  it("preserves every legacy dashboard transition", () => {
    expect(ALLOWED_TRANSITIONS.PENDING).toEqual(
      expect.arrayContaining([
        BookingStatus.CONFIRMED,
        BookingStatus.DECLINED,
        BookingStatus.ARCHIVED,
      ])
    );
    expect(ALLOWED_TRANSITIONS.CONFIRMED).toEqual(
      expect.arrayContaining([BookingStatus.DECLINED, BookingStatus.ARCHIVED])
    );
    expect(ALLOWED_TRANSITIONS.DECLINED).toEqual(
      expect.arrayContaining([BookingStatus.CONFIRMED, BookingStatus.ARCHIVED])
    );
  });

  it("keeps terminal states terminal", () => {
    expect(ALLOWED_TRANSITIONS.CANCELLED).toEqual([]);
    expect(ALLOWED_TRANSITIONS.COMPLETED).toEqual([]);
    expect(ALLOWED_TRANSITIONS.NO_SHOW).toEqual([]);
    expect(ALLOWED_TRANSITIONS.ARCHIVED).toEqual([]);
  });
});

describe("booking references", () => {
  it("uses the venue business date instead of UTC at the Tunis midnight boundary", () => {
    expect(createBookingReference(new Date("2026-09-12T23:30:00.000Z"), "A1B2C3D4")).toBe(
      "TR-20260913-A1B2C3D4"
    );
  });
});
