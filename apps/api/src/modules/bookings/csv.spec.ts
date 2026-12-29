import { describe, expect, it } from "vitest";
import { csvCell } from "./csv";

describe("CSV cells", () => {
  it.each(["=1+1", "+SUM(A1:A2)", "-2+3", "@SUM(A1:A2)"])(
    "neutralizes a direct spreadsheet formula prefix in %j",
    (value) => {
      expect(csvCell(value)).toBe(`"'${value}"`);
    }
  );

  it.each([" =1+1", "\t+SUM(A1:A2)", "\r\n-2+3", "\u00a0@SUM(A1:A2)", "\u200b=1+1"])(
    "neutralizes a spreadsheet formula prefix hidden after whitespace or control characters in %j",
    (value) => {
      expect(csvCell(value)).toBe(`"'${value}"`);
    }
  );

  it("quotes embedded double quotes without altering ordinary text", () => {
    expect(csvCell('The "Room"')).toBe('"The ""Room"""');
  });
});
