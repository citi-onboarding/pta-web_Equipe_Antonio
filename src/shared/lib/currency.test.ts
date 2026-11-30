import { describe, expect, it } from "vitest";

import { formatCents } from "./currency";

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
