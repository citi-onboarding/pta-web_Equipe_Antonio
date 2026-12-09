import { describe, expect, it } from "vitest";

import {
  formatCents,
  formatCentsForInput,
  parseReaisToCents,
} from "./currency";

// Intl separates the symbol with a no-break space so it never wraps alone.
const NBSP = " ";

describe("formatCents", () => {
  it("shows cents as Brazilian reais", () => {
    expect(formatCents(123456)).toBe(`R$${NBSP}1.234,56`);
    expect(formatCents(18450000)).toBe(`R$${NBSP}184.500,00`);
    expect(formatCents(5)).toBe(`R$${NBSP}0,05`);
  });

  it("shows zero as a real amount", () => {
    expect(formatCents(0)).toBe(`R$${NBSP}0,00`);
  });

  it("puts the typographic minus sign before negative amounts", () => {
    expect(formatCents(-98765)).toBe(`−R$${NBSP}987,65`);
  });

  it("refuses amounts that are not whole cents", () => {
    expect(() => formatCents(10.5)).toThrow(RangeError);
  });
});

describe("parseReaisToCents", () => {
  it.each([
    ["35000", 3500000],
    ["35.000,00", 3500000],
    ["R$ 1.234,5", 123450],
    [`R$${NBSP}35.000,00`, 3500000],
    ["  12,34 ", 1234],
    ["0,5", 50],
    ["0", 0],
    ["1234,56", 123456],
  ])("reads %j as %i cents", (text, cents) => {
    expect(parseReaisToCents(text)).toBe(cents);
  });

  it("accepts the largest amount the API stores and refuses one cent more", () => {
    expect(parseReaisToCents("21.474.836,47")).toBe(2147483647);
    expect(parseReaisToCents("21.474.836,48")).toBeNull();
  });

  it.each([
    "",
    "   ",
    "R$",
    "35.00",
    "1,234",
    "12,345",
    "-5",
    "−5",
    "abc",
    "1.23,00",
    "1..000",
    "1 000",
    "1.000.0",
    ",50",
  ])("refuses %j", (text) => {
    expect(parseReaisToCents(text)).toBeNull();
  });
});

describe("formatCentsForInput", () => {
  it("writes whole cents as reais without the currency symbol", () => {
    expect(formatCentsForInput(3000000)).toBe("30.000,00");
    expect(formatCentsForInput(2147483647)).toBe("21.474.836,47");
    expect(formatCentsForInput(5)).toBe("0,05");
    expect(formatCentsForInput(0)).toBe("0,00");
  });

  it("is read back as the same cents", () => {
    for (const cents of [0, 5, 123450, 3500000, 2147483647]) {
      expect(parseReaisToCents(formatCentsForInput(cents))).toBe(cents);
    }
  });
});
