import { SlotStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { publicSlotStatus } from "./availability.service";

describe("legacy-compatible availability presentation", () => {
  it("makes the first future slot phone-only on the current business day", () => {
    expect(publicSlotStatus(true, 0, SlotStatus.OPEN)).toBe("PHONE_ONLY");
    expect(publicSlotStatus(true, 0, SlotStatus.BLOCKED)).toBe("PHONE_ONLY");
    expect(publicSlotStatus(true, 1, SlotStatus.OPEN)).toBe("AVAILABLE");
  });

  it("hides non-open slots outside the phone-only exception", () => {
    expect(publicSlotStatus(false, 0, SlotStatus.OPEN)).toBe("AVAILABLE");
    expect(publicSlotStatus(false, 0, SlotStatus.RESERVED, "PENDING")).toBe("PENDING");
    expect(publicSlotStatus(false, 0, SlotStatus.RESERVED, "CONFIRMED")).toBe("BOOKED");
    expect(publicSlotStatus(false, 0, SlotStatus.BLOCKED)).toBe("BLOCKED");
    expect(publicSlotStatus(true, 1, SlotStatus.UNAVAILABLE)).toBe("UNAVAILABLE");
  });
});
