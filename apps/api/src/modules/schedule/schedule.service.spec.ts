import { describe, expect, it } from "vitest";
import { buildSlotIntervals } from "./schedule.service";

describe("legacy schedule generation", () => {
  it("uses an inclusive date range and fixed contiguous 90-minute intervals", () => {
    const slots = buildSlotIntervals({
      from: "2026-09-12",
      to: "2026-09-13",
      startTime: "18:00",
      endTime: "22:00",
    });
    expect(slots).toHaveLength(4);
    expect(slots.every((slot) => +slot.endsAt - +slot.startsAt === 90 * 60_000)).toBe(true);
    expect(slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      "2026-09-12T17:00:00.000Z",
      "2026-09-12T18:30:00.000Z",
      "2026-09-13T17:00:00.000Z",
      "2026-09-13T18:30:00.000Z",
    ]);
  });

  it("supports overnight ranges and discards a partial trailing interval", () => {
    const slots = buildSlotIntervals({
      from: "2026-09-12",
      to: "2026-09-12",
      startTime: "22:00",
      endTime: "01:15",
    });
    expect(slots).toHaveLength(2);
    expect(slots[0]?.startsAt.toISOString()).toBe("2026-09-12T21:00:00.000Z");
    expect(slots[1]?.endsAt.toISOString()).toBe("2026-09-13T00:00:00.000Z");
  });
});
