import { BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  businessDateString,
  isActiveBookingStatus,
  normalizeCustomerEmail,
  normalizeCustomerPhone,
} from "./booking-policy";

describe("booking policy", () => {
  it("normalizes the exact email and phone pair without guessing a country code", () => {
    expect(normalizeCustomerEmail(" Guest@Example.COM ")).toBe("guest@example.com");
    expect(normalizeCustomerPhone("+216 25 499 810")).toBe("21625499810");
    expect(normalizeCustomerPhone("00216-25-499-810")).toBe("21625499810");
    expect(normalizeCustomerPhone("25 499 810")).toBe("25499810");
  });

  it("uses Africa/Tunis rather than UTC for the booking day", () => {
    expect(businessDateString(new Date("2026-09-12T22:30:00.000Z"))).toBe("2026-09-12");
    expect(businessDateString(new Date("2026-09-12T23:30:00.000Z"))).toBe("2026-09-13");
    expect(businessDateString(new Date("2026-01-12T23:30:00.000Z"))).toBe("2026-01-13");
  });

  it("counts only pending, confirmed and checked-in bookings as active", () => {
    expect(isActiveBookingStatus(BookingStatus.PENDING)).toBe(true);
    expect(isActiveBookingStatus(BookingStatus.CONFIRMED)).toBe(true);
    expect(isActiveBookingStatus(BookingStatus.CHECKED_IN)).toBe(true);
    expect(isActiveBookingStatus(BookingStatus.DECLINED)).toBe(false);
    expect(isActiveBookingStatus(BookingStatus.ARCHIVED)).toBe(false);
    expect(isActiveBookingStatus(BookingStatus.CANCELLED)).toBe(false);
  });
});
