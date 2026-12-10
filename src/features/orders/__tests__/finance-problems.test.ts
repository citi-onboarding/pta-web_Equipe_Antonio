import { describe, expect, it } from "vitest";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import { financeProblem, reportedStatus } from "../lib/finance-problems";

const base = "https://node-boilerplate.dev/problems/";
const marker = "SENTINEL-9c1d";

function failure(
  status: number,
  type?: string,
  extra: Record<string, unknown> = {},
) {
  return new ApiError(marker, {
    status,
    url: "http://localhost:3001/api/v1/orders/1/approve",
    body: {
      ...(type ? { type: `${base}${type}` } : {}),
      title: marker,
      detail: marker,
      instance: marker,
      leaked: marker,
      ...extra,
    },
  });
}

const decided = "Este pedido já foi decidido.";
const approveUncertain =
  "Não foi possível confirmar a aprovação. Confira a fila antes de tentar de novo.";
const rejectUncertain =
  "Não foi possível confirmar a recusa. Confira a fila antes de tentar de novo.";
const forwardUncertain =
  "Não foi possível confirmar o encaminhamento. Confira o status do pedido.";

describe("forward problems", () => {
  it("explains that the order cannot be forwarded now", () => {
    expect(
      financeProblem("forward", failure(409, "order-not-forwardable")),
    ).toEqual({
      kind: "refused",
      message: "Este pedido não pode ser encaminhado agora.",
    });
  });

  it.each([
    [403, "Você não pode encaminhar este pedido."],
    [404, "Pedido não encontrado."],
    [400, "Confira a justificativa e tente de novo."],
    [
      429,
      "Muitos encaminhamentos em pouco tempo. Aguarde um minuto e tente de novo.",
    ],
  ])("gives a fixed message for %i", (status, message) => {
    expect(financeProblem("forward", failure(status))).toEqual({
      kind: "refused",
      message,
    });
  });

  it.each([
    ["a 503", failure(503)],
    ["a 500", failure(500)],
    ["a timeout", failure(408)],
    ["a network error", new TypeError("fetch failed")],
    [
      "a body outside the contract",
      new ApiContractError(marker, {
        status: 200,
        url: "http://localhost:3001/x",
        issues: [],
      }),
    ],
  ])("treats %s as unconfirmed", (_name, error) => {
    expect(financeProblem("forward", error)).toEqual({
      kind: "unconfirmed",
      message: forwardUncertain,
    });
  });

  it("gives the generic message to an unknown 409 type", () => {
    expect(financeProblem("forward", failure(409, "something-new"))).toEqual({
      kind: "unexpected",
      message: "Não foi possível encaminhar o pedido.",
    });
  });
});

describe("approve problems", () => {
  it("reads a decided order and one being sent as already decided", () => {
    expect(
      financeProblem("approve", failure(409, "order-not-awaiting-finance")),
    ).toEqual({ kind: "already-decided", message: decided, beingSent: false });
    expect(financeProblem("approve", failure(409, "order-being-sent"))).toEqual(
      { kind: "already-decided", message: decided, beingSent: true },
    );
  });

  it("lists the reasons of a customer that cannot be approved", () => {
    expect(
      financeProblem(
        "approve",
        failure(409, "customer-not-eligible", {
          reasons: ["OVERDUE_RECEIVABLES", "CUSTOMER_TRANSFERRED"],
        }),
      ),
    ).toEqual({
      kind: "not-eligible",
      reasons: ["OVERDUE_RECEIVABLES", "CUSTOMER_TRANSFERRED"],
    });
  });

  it("falls back to the generic message when the reasons are malformed", () => {
    expect(
      financeProblem(
        "approve",
        failure(409, "customer-not-eligible", { reasons: [] }),
      ),
    ).toMatchObject({ kind: "unexpected" });
  });

  it("shows only the Portuguese detail of an ERP refusal", () => {
    const problem = financeProblem(
      "approve",
      failure(422, "order-refused-by-erp", {
        detail: "O ERP recusou o item P00012.",
        productCodes: ["P00012"],
      }),
    );
    expect(problem).toEqual({
      kind: "erp-refused",
      detail: "O ERP recusou o item P00012.",
      productCodes: ["P00012"],
    });
    expect(JSON.stringify(problem)).not.toContain(marker);
  });

  it("tells a failed send from a send that is switched off", () => {
    expect(
      financeProblem("approve", failure(503, "order-send-failed")).kind,
    ).toBe("send-failed");
    // Like the send of an order: the decisions wait for a new read.
    expect(financeProblem("approve", failure(503))).toEqual({
      kind: "unconfirmed",
      message:
        "O envio pelo portal está indisponível agora e nada foi enviado. O pedido continua na fila.",
    });
  });

  it.each([
    [403, "Você não pode decidir este pedido."],
    [404, "Pedido não encontrado."],
    [400, "Confira o campo Quem autorizou e tente de novo."],
    [
      429,
      "Muitas aprovações em pouco tempo. Aguarde um minuto e tente de novo.",
    ],
  ])("gives a fixed message for %i", (status, message) => {
    expect(financeProblem("approve", failure(status))).toEqual({
      kind: "refused",
      message,
    });
  });

  it.each([
    ["a 500", failure(500)],
    ["a 502", failure(502)],
    ["a 504", failure(504)],
    ["a timeout", failure(408)],
    ["a network error", new TypeError("fetch failed")],
    [
      "a body outside the contract",
      new ApiContractError(marker, {
        status: 200,
        url: "http://localhost:3001/x",
        issues: [],
      }),
    ],
  ])("treats %s as unconfirmed", (_name, error) => {
    expect(financeProblem("approve", error)).toEqual({
      kind: "unconfirmed",
      message: approveUncertain,
    });
  });

  it("never carries the error or its body", () => {
    for (const status of [400, 403, 404, 409, 429, 500, 503]) {
      expect(
        JSON.stringify(financeProblem("approve", failure(status))),
      ).not.toContain(marker);
    }
  });
});

describe("reject problems", () => {
  it("reads a decided order as already decided", () => {
    expect(
      financeProblem("reject", failure(409, "order-not-awaiting-finance")),
    ).toEqual({ kind: "already-decided", message: decided, beingSent: false });
  });

  it("does not know order-being-sent, nor any other 409 type", () => {
    for (const type of ["order-being-sent", "something-new"]) {
      expect(financeProblem("reject", failure(409, type))).toEqual({
        kind: "unexpected",
        message: "Não foi possível recusar o pedido.",
      });
    }
  });

  it.each([
    [403, "Você não pode decidir este pedido."],
    [404, "Pedido não encontrado."],
    [400, "Confira o motivo e tente de novo."],
    [429, "Muitas recusas em pouco tempo. Aguarde um minuto e tente de novo."],
  ])("gives a fixed message for %i", (status, message) => {
    expect(financeProblem("reject", failure(status))).toEqual({
      kind: "refused",
      message,
    });
  });

  it.each([
    ["a 503", failure(503)],
    ["a 500", failure(500)],
    ["a timeout", failure(408)],
    ["a network error", new TypeError("fetch failed")],
    [
      "a body outside the contract",
      new ApiContractError(marker, {
        status: 200,
        url: "http://localhost:3001/x",
        issues: [],
      }),
    ],
  ])("treats %s as unconfirmed", (_name, error) => {
    expect(financeProblem("reject", error)).toEqual({
      kind: "unconfirmed",
      message: rejectUncertain,
    });
  });
});

describe("what is reported", () => {
  const contract = new ApiContractError(marker, {
    status: 200,
    url: "http://localhost:3001/x",
    issues: [],
  });

  it.each([
    ["a body outside the contract", contract, 200],
    ["an unknown 409", failure(409, "something-new"), 409],
    ["an unknown status", failure(418), 418],
    ["an uncertain 500", failure(500), null],
    ["a known refusal", failure(403), null],
    ["a network error", new TypeError("fetch failed"), null],
  ])("gives only the status of %s", (_name, error, status) => {
    for (const action of ["forward", "approve", "reject"] as const)
      expect(reportedStatus(financeProblem(action, error), error)).toBe(status);
  });
});

describe("S3-12 approval ceiling conflict", () => {
  it.each([
    [0, "Precisa da diretoria: passa 0% do limite"],
    [1500, "Precisa da diretoria: passa 15% do limite"],
    [2000, "Precisa da diretoria: passa 20% do limite"],
    [2001, "Precisa da diretoria: passa 20,01% do limite"],
    [3200, "Precisa da diretoria: passa 32% do limite"],
    [null, "Precisa da diretoria: o cliente está sem limite de crédito."],
  ] as const)(
    "uses fixed copy for %s basis points",
    (exceedsBasisPoints, message) => {
      expect(
        financeProblem(
          "approve",
          failure(409, "order-over-approval-ceiling", {
            creditLimitCents: exceedsBasisPoints === null ? -100 : 10_000_000,
            totalCents: 6_000_000,
            exceedsCents: 3_200_000,
            exceedsBasisPoints,
          }),
        ),
      ).toEqual({ kind: "over-ceiling", message });
    },
  );

  it("handles malformed credit figures as an unexpected approval response", () => {
    expect(
      financeProblem(
        "approve",
        failure(409, "order-over-approval-ceiling", {
          creditLimitCents: 10_000_000,
          totalCents: 6_000_000,
          exceedsCents: 3_200_000,
          exceedsBasisPoints: "3200",
        }),
      ),
    ).toMatchObject({ kind: "unexpected" });
  });
});
