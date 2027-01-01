import { describe, expect, it } from "vitest";
import {
  formatDecimalUSD,
  formatMinor,
  parseMoneyToMinor,
  parsePercentToBasisPoints,
  toMonthlyMinor,
} from "./money";

describe("parseMoneyToMinor", () => {
  it.each([
    ["0.01", 1],
    ["19.99", 1999],
    ["12.5", 1250],
    ["12.", 1200],
    ["$1,234.56", 123456],
    ["  0.10  ", 10],
    ["100", 10000],
    ["0.001", null],
    ["0.00", null],
    ["-5.00", null],
    ["abc", null],
    ["", null],
    ["1e2", null],
    ["99999999999999999999999999", null],
  ])("parses %s -> %s without floating-point maths", (input, expected) => {
    expect(parseMoneyToMinor(input)).toBe(expected);
  });
});

describe("formatMinor", () => {
  it.each([
    [0, "$0.00"],
    [1, "$0.01"],
    [1999, "$19.99"],
    [1234567, "$12,345.67"],
    [-505, "-$5.05"],
  ])("formats %i -> %s", (minor, expected) => {
    expect(formatMinor(minor)).toBe(expected);
  });

  it("renders a decimal USD string from integer cents", () => {
    expect(formatDecimalUSD(2053)).toBe("20.53");
  });
});

describe("helpers", () => {
  it("parses decimal percent strings without floats", () => {
    expect(parsePercentToBasisPoints("3.8")).toBe(380);
    expect(parsePercentToBasisPoints("10")).toBe(1000);
    expect(parsePercentToBasisPoints("3.855")).toBe(null);
  });

  it("divides yearly amounts by 12 with integer rounding", () => {
    expect(toMonthlyMinor(12000, "yearly")).toBe(1000);
    expect(toMonthlyMinor(1999, "yearly")).toBe(167);
    expect(toMonthlyMinor(1999, "monthly")).toBe(1999);
  });
});
