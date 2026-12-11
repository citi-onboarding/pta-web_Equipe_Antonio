import { describe, expect, it } from "vitest";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import { submissionProblem } from "../lib/submission-problems";

const base = "https://node-boilerplate.dev/problems/";
const marker = "SENTINEL-7f3a";
const credit = {
  availableCents: 2_500_000,
  totalCents: 2_680_000,
  exceedsCents: 180_000,
};
const priceItems = [
  { productCode: "P00012", oldUnitPriceCents: 1890, newUnitPriceCents: 1940 },
];

function failure(
  status: number,
  type?: string,
  extra: Record<string, unknown> = {},
  headers?: Record<string, string>,
) {
  return new ApiError(marker, {
    status,
    url: "http://localhost:3001/api/v1/orders/1/submit",
    body: {
      ...(type ? { type: `${base}${type}` } : {}),
      title: marker,
      detail: marker,
      leaked: marker,
      ...extra,
    },
    headers: new Headers(headers),
  });
}

const generic = "Não foi possível enviar o pedido.";
const uncertain =
  "Não foi possível confirmar o envio. Confira o status antes de enviar de novo.";
const unavailable =
  "O envio pelo portal está indisponível agora e nada foi enviado. Tente mais tarde ou envie o pedido pelo canal de sempre.";
const changed = "O pedido mudou. Confira o status atual.";

describe("submission problems", () => {
  it.each([
    ["missing", "Revise as linhas do PDF antes de enviar."],
    ["stale", "Os itens mudaram depois da revisão. Revise de novo."],
  ])("explains a PDF review that is %s", (reason, message) => {
    const error = failure(409, "import-review-required", { reason });

    expect(submissionProblem(error)).toStrictEqual({
      kind: "import-review-required",
      message,
    });
  });

  it("reads a block for credit only as a credit block", () => {
    const error = failure(409, "order-submit-blocked", {
      reasons: ["CREDIT_LIMIT"],
      credit,
    });

    expect(submissionProblem(error)).toStrictEqual({
      kind: "credit-blocked",
      credit,
    });
  });

  it.each([
    [["OVERDUE_RECEIVABLES"], credit, null],
    [["CUSTOMER_INACTIVE"], credit, null],
    [["CUSTOMER_BLOCKED"], credit, null],
    [["CUSTOMER_NOT_FOUND"], null, null],
    [["CREDIT_LIMIT", "OVERDUE_RECEIVABLES"], credit, credit],
  ])(
    "lists the reasons %j, with figures only for the credit limit",
    (reasons, sent, shown) => {
      const error = failure(409, "order-submit-blocked", {
        reasons,
        credit: sent,
      });

      expect(submissionProblem(error)).toStrictEqual({
        kind: "blocked",
        reasons,
        credit: shown,
      });
    },
  );

  it.each([
    "OVERDUE_RECEIVABLES",
    "CUSTOMER_BLOCKED",
    "CUSTOMER_INACTIVE",
    "CUSTOMER_NOT_FOUND",
  ])("reads a retry refused because of %s", (reason) => {
    const error = failure(409, "customer-not-eligible", { reasons: [reason] });

    expect(submissionProblem(error)).toStrictEqual({
      kind: "not-eligible",
      reasons: [reason],
    });
  });

  it("reads changed prices with the quote of the header", () => {
    const error = failure(
      409,
      "order-prices-changed",
      { items: priceItems, newTotalCents: 77_600 },
      { "Order-Price-Quote": "quote-1" },
    );

    expect(submissionProblem(error)).toStrictEqual({
      kind: "prices-changed",
      items: priceItems,
      newTotalCents: 77_600,
      quote: "quote-1",
    });
  });

  it("reads an order that is already being sent", () => {
    expect(submissionProblem(failure(409, "order-being-sent"))).toStrictEqual({
      kind: "being-sent",
    });
  });

  it("keeps the reason of an ERP refusal, the only server text shown", () => {
    const detail = "O ERP recusou o produto P00099.";
    const error = failure(422, "order-refused-by-erp", {
      detail,
      productCodes: ["P00099"],
    });

    expect(submissionProblem(error)).toStrictEqual({
      kind: "erp-refused",
      detail,
      productCodes: ["P00099"],
    });
  });

  it("reads an ERP refusal without product codes as refusing none", () => {
    const detail = "O ERP recusou o pedido.";
    const error = failure(422, "order-refused-by-erp", { detail });

    expect(submissionProblem(error)).toStrictEqual({
      kind: "erp-refused",
      detail,
      productCodes: [],
    });
  });

  it.each([
    [
      "unavailable products",
      failure(422, "product-not-available", { productCodes: ["X", "Y"] }),
      "Produto indisponível para pedido: X, Y.",
    ],
    [
      "another rule",
      failure(422, "order-has-no-items"),
      "Não foi possível enviar o pedido. Confira os itens.",
    ],
    ["403", failure(403), "Você não pode enviar este pedido."],
    ["404", failure(404), "Pedido não encontrado."],
    ["no longer a draft", failure(409, "order-not-draft"), changed],
    ["not retryable", failure(409, "order-not-retryable"), changed],
    [
      "a stale check",
      failure(409, "order-submission-stale"),
      "O pedido mudou durante a conferência. Confira e envie de novo.",
    ],
  ])("explains %s and reads the order again", (_name, error, message) => {
    expect(submissionProblem(error)).toStrictEqual({
      kind: "refused",
      message,
      reread: true,
    });
  });

  it("explains too many attempts without reading again", () => {
    expect(submissionProblem(failure(429))).toStrictEqual({
      kind: "refused",
      message: "Muitas tentativas de envio. Aguarde um minuto e tente de novo.",
      reread: false,
    });
  });

  it("leaves a failed delivery to the status read", () => {
    expect(submissionProblem(failure(503, "order-send-failed"))).toStrictEqual({
      kind: "send-failed",
    });
  });

  it("tells that sending is unavailable on any other 503", () => {
    expect(submissionProblem(failure(503))).toStrictEqual({
      kind: "unconfirmed",
      message: unavailable,
    });
  });

  it.each([
    ["a network error", new TypeError(marker)],
    ["a timeout", new DOMException(marker, "TimeoutError")],
    ["408", failure(408)],
    ["500", failure(500)],
    ["502", failure(502)],
    ["504", failure(504)],
  ])("cannot confirm the send after %s", (_name, error) => {
    expect(submissionProblem(error)).toStrictEqual({
      kind: "unconfirmed",
      message: uncertain,
    });
  });

  it("cannot confirm a success outside the contract and reports its status", () => {
    const error = new ApiContractError(marker, {
      status: 200,
      url: "http://localhost:3001/api/v1/orders/1/submit",
      issues: [],
    });

    expect(submissionProblem(error)).toStrictEqual({
      kind: "unconfirmed",
      message: uncertain,
      unexpectedStatus: 200,
    });
  });

  it.each([
    ["an unknown 409 type", failure(409, "something-new")],
    [
      "an unknown reason",
      failure(409, "order-submit-blocked", {
        reasons: ["SOMETHING_NEW"],
        credit,
      }),
    ],
    [
      "a credit limit block without figures",
      failure(409, "order-submit-blocked", {
        reasons: ["CREDIT_LIMIT"],
        credit: null,
      }),
    ],
    [
      "changed prices without the quote",
      failure(409, "order-prices-changed", {
        items: priceItems,
        newTotalCents: 77_600,
      }),
    ],
    ["a 409 without a type", failure(409)],
    ["an unexpected status", failure(400)],
  ])("gives only a generic answer to %s", (_name, error) => {
    expect(submissionProblem(error)).toStrictEqual({
      kind: "unexpected",
      message: generic,
      unexpectedStatus: error.status,
    });
  });

  it("carries no server text out of an error body", () => {
    const errors = [
      failure(409, "something-new"),
      failure(409, "order-submit-blocked", {
        reasons: ["CREDIT_LIMIT"],
        credit: { ...credit, leaked: marker },
      }),
      failure(422, "order-has-no-items"),
      failure(403),
      failure(500),
      failure(503),
    ];

    for (const error of errors)
      expect(JSON.stringify(submissionProblem(error))).not.toContain(marker);
  });
});
