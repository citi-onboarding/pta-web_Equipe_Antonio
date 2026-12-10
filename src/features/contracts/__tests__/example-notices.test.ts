import { describe, expect, it } from "vitest";

import {
  addDays,
  formatCivilDate,
  todayInRecife,
} from "@/shared/lib/civil-date";

import { createExampleNoticesSource } from "../api/notices-source";
import { getExampleNotices } from "../lib/example-notices";
import { noticesResponseSchema } from "../types/notices";

const sampleInstant = Date.UTC(2026, 11, 4, 15, 0);

describe("example contract notices", () => {
  it("provides two manager notices in the intended urgency order", async () => {
    const response = await getExampleNotices("MANAGER", sampleInstant);

    expect(noticesResponseSchema.parse(response)).toEqual(response);
    expect(
      response.notices.map(({ kind, detail, link }) => ({
        kind,
        detail,
        link,
      })),
    ).toEqual([
      {
        kind: "contract_notice_overdue",
        detail: `Contrato EX-2025-044 de Iluminação Exemplo Ltda: o prazo de aviso venceu em ${formatCivilDate(addDays(todayInRecife(sampleInstant), -10))}.`,
        link: "/contratos",
      },
      {
        kind: "contract_notice",
        detail: `Contrato EX-2025-052 de Comercial Fictícia ME: avisar até ${formatCivilDate(addDays(todayInRecife(sampleInstant), 12))}.`,
        link: "/contratos",
      },
    ]);
  });

  it("provides the seller notice linked to the invented customer record", async () => {
    const response = await getExampleNotices("SELLER", sampleInstant);

    expect(noticesResponseSchema.parse(response)).toEqual(response);
    expect(response.notices).toHaveLength(1);
    expect(response.notices[0]).toMatchObject({
      kind: "contract_notice",
      detail: `Contrato EX-2025-060 de Obras Pitanga Ltda: avisar até ${formatCivilDate(addDays(todayInRecife(sampleInstant), 12))}.`,
      link: "/clientes/EX-C-9001",
    });
  });

  it("creates a sample source without requesting the API", async () => {
    const source = createExampleNoticesSource("MANAGER", () => sampleInstant);

    expect(source.kind).toBe("example");
    await expect(source.getNotices()).resolves.toMatchObject({
      asOf: todayInRecife(sampleInstant),
      notices: expect.any(Array),
    });
  });
});
