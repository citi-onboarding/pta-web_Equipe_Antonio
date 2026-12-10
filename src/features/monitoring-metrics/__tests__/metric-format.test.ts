import { describe, expect, it } from "vitest";

import {
  formatShare,
  measuredSinceText,
  reasonText,
} from "../lib/metric-format";

describe("formatShare", () => {
  it.each([
    [5000, "50%"],
    [3333, "33,33%"],
    [3350, "33,5%"],
    [0, "0%"],
    [10000, "100%"],
    [1, "0,01%"],
  ])("shows %i basis points as %s", (basisPoints, text) => {
    expect(formatShare(basisPoints)).toBe(text);
  });
});

describe("measuredSinceText", () => {
  it("tells since when a source is measured", () => {
    expect(measuredSinceText("2026-11-05")).toBe("Medido desde 05/11/2026");
  });

  it("says there is no measurement yet", () => {
    expect(measuredSinceText(null)).toBe("Ainda sem medição");
  });
});

describe("reasonText", () => {
  it.each([
    ["erp_count_partial", "Contagem do ERP incompleta neste mês."],
    ["erp_order_date_missing", "O ERP não informou a data de alguns pedidos."],
    [
      "erp_order_listing_unordered",
      "A lista de pedidos do ERP veio fora de ordem.",
    ],
    ["erp_count_zero", "Nenhum pedido do ERP neste mês."],
    [
      "erp_count_below_portal",
      "O total do ERP ficou menor que o do portal; conferindo.",
    ],
    ["portal_writes_off", "O envio de pedidos ao ERP está desligado."],
  ] as const)("explains %s", (reason, text) => {
    expect(reasonText(reason, null)).toBe(text);
  });

  it("says since when the ERP orders are counted", () => {
    expect(reasonText("erp_count_not_started", "2026-12-01")).toBe(
      "O total de pedidos do ERP começou a ser contado em 01/12/2026.",
    );
  });

  it("says the count has not started when there is no date", () => {
    expect(reasonText("erp_count_not_started", null)).toBe(
      "O total de pedidos do ERP ainda não começou a ser contado.",
    );
  });
});
