import { describe, expect, it } from "vitest";
import { dateWithinRange, isIsoCalendarDate, venueDate } from "../lib/venue-date";
import { isLocale, localeDirection, locales } from "./config";
import { dictionary } from "./dictionaries";

describe("public locale foundations", () => {
  it("supports French, English, and right-to-left Arabic", () => {
    expect(locales).toEqual(["fr", "en", "ar"]);
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(localeDirection("fr")).toBe("ltr");
    expect(localeDirection("ar")).toBe("rtl");
  });

  it("provides booking copy for every locale", () => {
    for (const locale of locales) {
      expect(dictionary(locale).booking.submit.length).toBeGreaterThan(3);
      expect(dictionary(locale).booking.requestNotice.length).toBeGreaterThan(10);
    }
  });

  it("calculates public dates in the venue timezone", () => {
    expect(venueDate(0, new Date("2026-09-07T23:30:00.000Z"))).toBe("2026-09-08");
  });

  it("rejects malformed and out-of-window availability dates", () => {
    expect(isIsoCalendarDate("2026-02-29")).toBe(false);
    expect(isIsoCalendarDate("2028-02-29")).toBe(true);
    expect(dateWithinRange("2026-09-10", "2026-09-10", "2027-03-09")).toBe(true);
    expect(dateWithinRange("2020-01-01", "2026-09-10", "2027-03-09")).toBe(false);
    expect(dateWithinRange("2030-01-01", "2026-09-10", "2027-03-09")).toBe(false);
  });
});
