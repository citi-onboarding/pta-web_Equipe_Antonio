import { describe, expect, it } from "vitest";

import { ApiError } from "@/shared/lib/api/errors";

import {
  isCustomerNotEligible,
  needsOrderRead,
  saveErrorMessage,
} from "../lib/order-problems";

const base = "https://node-boilerplate.dev/problems/";
function problem(status: number, body: unknown) {
  return new ApiError("refused", { status, url: "api/v1/orders", body });
}

describe("order problems", () => {
  it("names the server's cause and product codes", () => {
    expect(
      saveErrorMessage(
        problem(422, {
          type: `${base}product-not-available`,
          productCodes: ["P1", "P2"],
        }),
      ),
    ).toBe("Produto indisponível para pedido: P1, P2.");
    expect(
      saveErrorMessage(
        problem(422, {
          type: `${base}quantity-too-large`,
          productCodes: ["P1"],
        }),
      ),
    ).toBe("A quantidade total passa de 9.999: P1.");
    expect(
      saveErrorMessage(problem(409, { type: `${base}order-not-draft` })),
    ).toBe("O pedido não aceita mais alterações.");
    expect(saveErrorMessage(problem(403, {}))).toBe(
      "Você não tem acesso a este pedido.",
    );
    expect(saveErrorMessage(problem(404, {}))).toBe("Pedido não encontrado.");
  });

  it("falls back to the general message for unknown or malformed bodies", () => {
    const general =
      "Não foi possível salvar o pedido. Confira os itens e tente novamente.";
    expect(saveErrorMessage(problem(422, { type: 42 }))).toBe(general);
    expect(
      saveErrorMessage(problem(422, { type: "https://other.test/x" })),
    ).toBe(general);
    expect(
      saveErrorMessage(problem(422, { type: `${base}product-not-available` })),
    ).toBe(general);
    expect(saveErrorMessage(new Error("offline"))).toBe(
      "Não foi possível confirmar se o pedido foi salvo.",
    );
  });

  it("recognizes an ineligible customer and the statuses that need a new read", () => {
    expect(
      isCustomerNotEligible(
        problem(409, { type: `${base}customer-not-eligible` }),
      ),
    ).toBe(true);
    expect(isCustomerNotEligible(problem(503, {}))).toBe(false);
    expect(
      [403, 404, 408, 409, 503].map((status) =>
        needsOrderRead(problem(status, {})),
      ),
    ).toEqual([true, true, true, true, true]);
    expect(needsOrderRead(problem(422, {}))).toBe(false);
    expect(needsOrderRead(new Error("offline"))).toBe(true);
  });
});
