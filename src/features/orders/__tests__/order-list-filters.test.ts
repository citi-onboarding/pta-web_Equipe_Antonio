import { describe, expect, it } from "vitest";

import {
  parseOrderListFilters,
  orderListSearchParams,
} from "../lib/order-list-filters";
import { orderStatusPresentation } from "../lib/order-status";

function parse(query: string | URLSearchParams, canFilterSeller = true) {
  return parseOrderListFilters(new URLSearchParams(query), canFilterSeller);
}
describe("order list URL filters", () => {
  it("trims codes and preserves the exact status and valid page", () => {
    expect(
      parse(
        "customer=+C0007+&status=SEND_ERROR&seller=+Juliana+Freitas+&page=2",
      ),
    ).toEqual({
      customer: "C0007",
      status: "SEND_ERROR",
      seller: "Juliana Freitas",
      page: 2,
    });
  });

  it("drops a seller filter for sellers even in a direct URL", () => {
    expect(parse("seller=Nilo&status=XYZ&page=0", false)).toEqual({ page: 1 });
  });

  it.each([
    ["blank codes", { customer: "   ", seller: " " }],
    ["overlong codes", { customer: "C".repeat(65), seller: "S".repeat(101) }],
    ["unknown status", { status: "UNKNOWN" }],
  ])("drops %s", (_scenario, params) => {
    expect(parse(new URLSearchParams(params))).toEqual({ page: 1 });
  });
  it.each(["", "0", "01", "1.5", "-2", "100001"])(
    "defaults invalid page %j to one",
    (page) => {
      expect(parse(new URLSearchParams({ page }))).toEqual({ page: 1 });
    },
  );

  it("accepts the maximum page and boundary lengths", () => {
    const customer = "C".repeat(64);
    const seller = "S".repeat(100);

    expect(
      parse(new URLSearchParams({ customer, seller, page: "100000" })),
    ).toEqual({ customer, seller, page: 100000 });
  });

  it("serializes valid filters and omits the default page", () => {
    expect(
      orderListSearchParams({
        customer: "C0007",
        status: "SENT",
        seller: "S & A",
        page: 1,
      }).toString(),
    ).toBe("customer=C0007&status=SENT&seller=S+%26+A");
    expect(orderListSearchParams({ page: 2 }).toString()).toBe("page=2");
  });
});

describe("order status presentation", () => {
  it.each([
    ["DRAFT", "Rascunho", "neutral"],
    ["SENDING", "Enviando", "neutral"],
    ["SENT", "Enviado ao ERP", "ok"],
    ["SEND_ERROR", "Erro de envio", "bad"],
    ["CREDIT_BLOCKED", "Bloqueado por crédito", "bad"],
    ["AWAITING_FINANCE", "Aguardando financeiro", "warn"],
    ["APPROVED", "Aprovado", "ok"],
    ["REJECTED", "Recusado", "bad"],
  ] as const)(
    "presents %s with its Portuguese label and semantic tone",
    (status, label, tone) => {
      expect(orderStatusPresentation[status]).toEqual({ label, tone });
    },
  );
});
