import { describe, expect, it } from "vitest";

import {
  addLine,
  parseQuantity,
  removeLine,
  setLineQuantity,
} from "../lib/order-lines";

const first = { productCode: "P00012", quantity: 40 };

describe("order line changes", () => {
  it.each([
    ["1", 1],
    ["9999", 9999],
    [" 40 ", 40],
  ])("accepts whole quantity %j", (input, expected) => {
    expect(parseQuantity(input)).toBe(expected);
  });

  it.each(["", "0", "2,5", "2.5", "-1", "10000", "NaN"])(
    "rejects invalid quantity %j",
    (input) => {
      expect(parseQuantity(input)).toBeNull();
    },
  );

  it("adds a new product and sums a duplicate in one line", () => {
    expect(addLine([first], "P00031", 300)).toEqual({
      ok: true,
      items: [first, { productCode: "P00031", quantity: 300 }],
    });
    expect(addLine([first], "P00012", 2)).toEqual({
      ok: true,
      items: [{ productCode: "P00012", quantity: 42 }],
    });
  });

  it("refuses summed overflow without changing existing lines", () => {
    expect(addLine([first], "P00012", 9960)).toEqual({
      ok: false,
      reason: "quantity-too-large",
    });
    expect(first.quantity).toBe(40);
  });

  it("allows the 50th distinct line and rejects the 51st", () => {
    const fortyNine = Array.from({ length: 49 }, (_, index) => ({
      productCode: `P${index}`,
      quantity: 1,
    }));
    const fifty = addLine(fortyNine, "P050", 1);
    expect(fifty).toMatchObject({ ok: true, items: { length: 50 } });
    if (!fifty.ok) throw new Error("Expected the 50th line to be accepted.");
    expect(addLine(fifty.items, "P051", 1)).toEqual({
      ok: false,
      reason: "too-many-items",
    });
    expect(addLine(fifty.items, "P050", 1)).toMatchObject({ ok: true });
  });

  it("changes a line quantity or removes it", () => {
    expect(setLineQuantity([first], "P00012", 9999)).toEqual({
      ok: true,
      items: [{ productCode: "P00012", quantity: 9999 }],
    });
    expect(setLineQuantity([first], "P00012", 0)).toEqual({
      ok: false,
      reason: "invalid-quantity",
    });
    expect(removeLine([first], "P00012")).toEqual([]);
  });
});
