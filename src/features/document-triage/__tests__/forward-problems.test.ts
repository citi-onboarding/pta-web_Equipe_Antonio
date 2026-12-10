import { describe, expect, it } from "vitest";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import {
  forwardDownloadMessage,
  forwardMessage,
} from "../lib/forward-problems";
import { problemBase } from "./triage-fixtures";

function refusal(status: number, type?: string) {
  return new ApiError("SERVER-MESSAGE", {
    status,
    url: "api/v1/document-forwards",
    body: {
      type: type ? `${problemBase}${type}` : "about:blank",
      detail: "SERVER-DETAIL com dados do cliente",
    },
  });
}

const unconfirmed =
  "Não foi possível confirmar o encaminhamento. Confira em Documentos encaminhados.";

describe("forward messages", () => {
  it.each([
    [refusal(400), "Não foi possível encaminhar o documento."],
    [refusal(415), "Não foi possível encaminhar o documento."],
    [refusal(403), "Você não pode encaminhar documentos."],
    [refusal(404), "Este documento não pode ser encaminhado por você."],
    [
      refusal(409, "document-not-forwardable"),
      "Só documentos classificados como outro podem ser encaminhados.",
    ],
    [
      refusal(409, "document-already-forwarded"),
      "Este documento já foi encaminhado para outro destino.",
    ],
    [refusal(429), "Muitas tentativas. Aguarde um minuto."],
    [refusal(500), unconfirmed],
    [refusal(503), unconfirmed],
    [refusal(409, "something-new"), unconfirmed],
    [new TypeError("Failed to fetch"), unconfirmed],
    [
      new ApiContractError("body outside the schema", {
        status: 201,
        url: "api/v1/document-forwards",
        issues: [],
      }),
      unconfirmed,
    ],
  ])("maps %s to its fixed text", (error, message) => {
    expect(forwardMessage(error)).toBe(message);
  });

  it("never shows what the server wrote", () => {
    for (const status of [400, 403, 404, 409, 429, 500]) {
      expect(forwardMessage(refusal(status))).not.toMatch(/SERVER/);
    }
  });
});

describe("forwarded download messages", () => {
  it("says the PDF is gone, missing, or could not be downloaded", () => {
    expect(forwardDownloadMessage(refusal(410))).toBe(
      "PDF indisponível: apagado depois de 90 dias.",
    );
    expect(forwardDownloadMessage(refusal(404))).toBe(
      "Documento não encontrado.",
    );
    expect(forwardDownloadMessage(refusal(500))).toBe(
      "Não foi possível baixar o PDF.",
    );
    expect(forwardDownloadMessage(new TypeError("Failed to fetch"))).toBe(
      "Não foi possível baixar o PDF.",
    );
  });
});
