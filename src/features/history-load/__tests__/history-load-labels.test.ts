import { describe, expect, it } from "vitest";

import { actionLabel, reasonLabel } from "../lib/history-load-labels";

describe("history load labels", () => {
  it.each([
    ["customer_unmatched", "Cliente sem correspondência"],
    ["seller_unmatched", "Vendedor sem correspondência"],
    ["duplicate_item", "Item repetido"],
    ["erp_cutoff", "Título a partir de 01/10/2026 (fica com o ERP)"],
    ["date_format", "Data em outro formato"],
  ])("names %s in Portuguese", (code, label) => {
    expect(reasonLabel(code)).toBe(label);
  });

  it("shows an unknown reason code as received", () => {
    expect(reasonLabel("new_reason")).toBe("new_reason");
  });

  it.each([
    ["corrected", "Corrigida"],
    ["discarded", "Descartada"],
    ["pending", "Pendente"],
  ] as const)("names the action %s", (action, label) => {
    expect(actionLabel(action)).toBe(label);
  });
});
