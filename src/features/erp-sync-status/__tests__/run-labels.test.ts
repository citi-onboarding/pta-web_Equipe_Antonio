import { describe, expect, it } from "vitest";

import {
  describeFailureKind,
  describeRunOutcome,
  savedRecordsLabel,
} from "../lib/run-labels";

describe("describeFailureKind", () => {
  it.each([
    ["rate_limited", "o ERP limitou as consultas"],
    ["unavailable", "o ERP está fora do ar"],
    ["rejected_credentials", "o ERP recusou as credenciais do portal"],
    ["timeout", "o ERP demorou demais para responder"],
    ["invalid_payload", "o ERP enviou dados fora do formato"],
    ["lease_lost", "outra execução assumiu a rodada"],
    ["unexpected", "erro inesperado no servidor"],
    ["not_found", "o ERP não encontrou o recurso"],
    ["invalid_request", "o ERP recusou a consulta"],
    ["brand_new_kind", "erro inesperado (código brand_new_kind)"],
    [null, "erro inesperado"],
    ["<script>", "erro inesperado"],
    ["a".repeat(41), "erro inesperado"],
    ["toString", "erro inesperado"],
    ["constructor", "erro inesperado (código constructor)"],
  ])("describes %s", (kind, text) => {
    expect(describeFailureKind(kind)).toBe(text);
  });
});

// Noon in Recife on 05/12/2026.
const now = Date.parse("2026-12-05T15:00:00Z");

describe("describeRunOutcome", () => {
  it.each([
    [{ kind: "completed" } as const, "Sincronização concluída.", false],
    [
      { kind: "interrupted" } as const,
      "Sincronização interrompida antes do fim. Os dados salvos até ali foram mantidos.",
      true,
    ],
    [
      {
        kind: "cooling_down",
        until: Date.parse("2026-12-05T18:40:00Z"),
      } as const,
      "O ERP pediu uma pausa. Aguarde até 15:40 para sincronizar de novo.",
      true,
    ],
    [
      {
        kind: "cooling_down",
        until: Date.parse("2026-12-06T12:00:00Z"),
      } as const,
      "O ERP pediu uma pausa. Aguarde até 06/12 às 09h00 para sincronizar de novo.",
      true,
    ],
    [
      {
        kind: "cooling_down",
        until: Date.parse("2026-12-06T02:30:00Z"),
      } as const,
      "O ERP pediu uma pausa. Aguarde até 23:30 para sincronizar de novo.",
      true,
    ],
    [
      { kind: "cooling_down", until: null } as const,
      "O ERP pediu uma pausa. Aguarde alguns minutos para sincronizar de novo.",
      true,
    ],
    [
      { kind: "already_running" } as const,
      "Já há uma sincronização em andamento. Aguarde ela terminar.",
      true,
    ],
    [
      { kind: "failed", failureKind: "unavailable" } as const,
      "A sincronização falhou: o ERP está fora do ar. Tente novamente em alguns minutos.",
      true,
    ],
    [
      { kind: "forbidden" } as const,
      "Você não tem permissão para sincronizar.",
      true,
    ],
    [
      { kind: "unavailable" } as const,
      "Não foi possível sincronizar agora. Tente novamente em instantes.",
      true,
    ],
  ])("explains %o", (outcome, text, problem) => {
    expect(describeRunOutcome(outcome, now)).toEqual({ text, problem });
  });
});

describe("savedRecordsLabel", () => {
  it("uses singular and plural", () => {
    expect(savedRecordsLabel(1)).toBe("1 registro salvo");
    expect(savedRecordsLabel(0)).toBe("0 registros salvos");
    expect(savedRecordsLabel(120)).toBe("120 registros salvos");
    expect(savedRecordsLabel(23_509)).toBe("23.509 registros salvos");
  });
});
