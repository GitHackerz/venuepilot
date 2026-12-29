import { BookingStatus, LocaleCode, RoomIntensity, SlotStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  normalizeBookingStatus,
  normalizeLocale,
  normalizePhone,
  normalizeRoomIntensity,
  normalizeSlotStatus,
  stableReference,
} from "./normalize";

describe("legacy normalization", () => {
  it("maps collection semantics into a single booking status", () => {
    expect(normalizeBookingStatus("reservations")).toBe(BookingStatus.PENDING);
    expect(normalizeBookingStatus("approvedreservations")).toBe(BookingStatus.CONFIRMED);
    expect(normalizeBookingStatus("declinedreservations")).toBe(BookingStatus.DECLINED);
    expect(normalizeBookingStatus("deletedreservations")).toBe(BookingStatus.ARCHIVED);
  });

  it("does not reopen unavailable legacy slots", () => {
    expect(normalizeSlotStatus("available", false)).toBe(SlotStatus.UNAVAILABLE);
    expect(normalizeSlotStatus("blocked", true)).toBe(SlotStatus.BLOCKED);
    expect(normalizeSlotStatus("available", true)).toBe(SlotStatus.OPEN);
  });

  it("normalizes locale and customer phone safely", () => {
    expect(normalizeLocale("EN")).toBe(LocaleCode.en);
    expect(normalizeLocale("unknown")).toBe(LocaleCode.fr);
    expect(normalizePhone("+216 25 499 810")).toBe("21625499810");
    expect(normalizePhone("00216 25 499 810")).toBe("21625499810");
  });

  it("maps legacy room difficulty without inventing unknown values", () => {
    expect(normalizeRoomIntensity("medium")).toBe(RoomIntensity.MEDIUM);
    expect(normalizeRoomIntensity("hard")).toBe(RoomIntensity.HIGH);
    expect(normalizeRoomIntensity("unknown")).toBeNull();
  });

  it("creates a deterministic non-PII booking reference", () => {
    expect(stableReference("6776fb4236bbfb0a49e475b5")).toBe("MIG-0A49E475B5");
  });
});
