import { describe, expect, it } from "vitest";

import { formatCnpj } from "../lib/format-cnpj";

describe("formatCnpj", () => {
  it.each(["12345678000190", "12.345.678/0001-90", "12 345 678 0001 90"])(
    "masks exactly fourteen digits in %j",
    (input) => expect(formatCnpj(input)).toBe("12.345.678/0001-90"),
  );

  it.each(["1234567800019", "123456780001900", "", "not a CNPJ", "  123  "])(
    "preserves an input without exactly fourteen digits: %j",
    (input) => expect(formatCnpj(input)).toBe(input),
  );
});
