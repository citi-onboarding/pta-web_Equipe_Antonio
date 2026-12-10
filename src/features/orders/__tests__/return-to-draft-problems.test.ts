import { describe, expect, it } from "vitest";

import { ApiError } from "@/shared/lib/api/errors";

import { returnToDraftMessage } from "../lib/return-to-draft-problems";

const base = "https://node-boilerplate.dev/problems/";
const unconfirmed =
  "Não foi possível confirmar a volta ao rascunho. Confira o status do pedido.";

describe("S3-12 return problem messages", () => {
  it.each([
    [400, undefined, true, "Não foi possível voltar o pedido ao rascunho."],
    [415, undefined, true, "Não foi possível voltar o pedido ao rascunho."],
    [
      403,
      undefined,
      true,
      "Só o vendedor do cliente pode voltar este pedido ao rascunho.",
    ],
    [404, undefined, true, "Pedido não encontrado."],
    [
      409,
      base + "order-erp-presence-unknown",
      true,
      "Ainda não dá para saber se o pedido está no ERP. Tente de novo em alguns minutos.",
    ],
    [
      409,
      base + "order-in-erp",
      true,
      "O pedido está no ERP. Use Tentar de novo para registrá-lo.",
    ],
    [
      409,
      base + "order-in-erp",
      false,
      "O pedido está no ERP e não pode voltar ao rascunho.",
    ],
    [
      409,
      base + "order-being-sent",
      true,
      "O pedido ainda está sendo enviado. Aguarde alguns segundos e tente de novo.",
    ],
    [
      409,
      base + "order-not-returnable",
      true,
      "Este pedido não pode voltar ao rascunho agora.",
    ],
    [409, base + "other", true, unconfirmed],
    [429, undefined, true, "Muitas tentativas. Aguarde um minuto."],
    [503, undefined, true, "O envio de pedidos está desligado agora."],
    [503, "about:blank", true, "O envio de pedidos está desligado agora."],
    [503, base + "other", true, unconfirmed],
    [503, "https://example.test/infrastructure", true, unconfirmed],
    [500, undefined, true, unconfirmed],
  ] as const)(
    "maps %s %s for owner %s using fixed copy",
    (status, type, owner, message) => {
      const error = new ApiError("Technical error", {
        status,
        url: "api/v1/orders/example/back-to-draft",
        body: { type, detail: "Private server detail" },
      });
      expect(returnToDraftMessage(error, owner)).toBe(message);
    },
  );

  it("handles errors without an HTTP response", () => {
    expect(returnToDraftMessage(new Error("Network failure"), true)).toBe(
      unconfirmed,
    );
  });
});
