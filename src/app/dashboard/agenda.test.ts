import { describe, expect, it } from "vitest";

import type { Contract } from "@/features/contracts/types/contracts";
import type { FinanceQueueOrder } from "@/features/orders/types/finance";
import type { OverdueCustomer } from "@/features/sales-dashboard/types/sales-dashboard";

import {
  buildAgenda,
  handledCount,
  openMattersSubtitle,
  rankAgenda,
  shownOfTotal,
  signalSentence,
  talkMessage,
  whatsAppLink,
} from "./agenda";
import { weeklySummaryText } from "./weekly-summary";

/** Intl writes a no-break space after R$; the expectations use a plain one. */
const plain = (text: string) => text.replaceAll(String.fromCharCode(0xa0), " ");

function contract(
  code: string,
  situation: Contract["situation"],
  noticeDeadline = "2026-11-09",
  number = `CT-${code}`,
): Contract {
  return {
    number,
    customer: { code, companyName: `Company ${code}` },
    endsOn: "2027-01-09",
    noticeDeadline,
    situation,
    hasAmendment: false,
  };
}

function overdue(
  code: string,
  maxDaysOverdue: number,
  seller = `Seller of ${code}`,
): OverdueCustomer {
  return {
    customerCode: code,
    companyName: `Company ${code}`,
    seller,
    state: "PE",
    overdueCents: 150_000,
    maxDaysOverdue,
    receivables: [
      {
        number: 1,
        amountCents: 100_000,
        dueOn: "2026-11-01",
        daysOverdue: maxDaysOverdue,
      },
      { number: 2, amountCents: 50_000, dueOn: "2026-11-20", daysOverdue: 3 },
    ],
  };
}

function order(
  code: string,
  forwardedAt: string,
  id = "00000000-0000-4000-8000-000000000001",
): FinanceQueueOrder {
  return {
    id,
    customer: { code, companyName: `Company ${code}` },
    seller: "V004",
    totalCents: 338_490,
    availableCents: 182_785,
    creditLimitCents: 1_000_000,
    exceedsCents: 155_705,
    exceedsBasisPoints: 1558,
    withinApprovalCeiling: true,
    justification: "Sample justification.",
    forwardedAt,
  };
}

describe("buildAgenda", () => {
  it("groups signals by customer and orders passed deadline, two signals, near deadline, overdue", () => {
    const agenda = buildAgenda({
      contracts: [
        contract("EX-C44", "notice_overdue"),
        contract("C-1", "notify_by", "2026-12-20"),
        contract("C-9", "on_track"),
        contract("C-8", "expired"),
        contract("C-7", "notify_by", "2026-12-15"),
      ],
      overdue: [overdue("C-3", 44), overdue("C-1", 20)],
    });

    expect(agenda.map((matter) => matter.customerCode)).toEqual([
      "EX-C44",
      "C-1",
      "C-7",
      "C-3",
    ]);
    expect(agenda[0]).toEqual({
      customerCode: "EX-C44",
      companyName: "Company EX-C44",
      signals: [expect.objectContaining({ situation: "notice_overdue" })],
    });
    expect(agenda[1].seller).toBe("Seller of C-1");
    expect(agenda[1].signals.map((signal) => signal.kind)).toEqual([
      "contract",
      "overdue",
    ]);
  });

  it("keeps the most urgent contract of a customer", () => {
    const [matter] = buildAgenda({
      contracts: [
        contract("C-1", "notify_by", "2026-12-01", "A"),
        contract("C-1", "notice_overdue", "2026-11-30", "B"),
        contract("C-1", "notice_overdue", "2026-11-10", "C"),
      ],
    });
    expect(matter.signals).toEqual([
      expect.objectContaining({ number: "C", situation: "notice_overdue" }),
    ]);
  });

  it("orders overdue customers by the longest delay and stops at five", () => {
    const agenda = buildAgenda({
      overdue: [3, 50, 9, 44, 1, 12, 30, 7].map((days, index) =>
        overdue(`C-${index}`, days),
      ),
    });
    expect(agenda.map((matter) => matter.customerCode)).toEqual([
      "C-1",
      "C-3",
      "C-6",
      "C-5",
      "C-2",
    ]);
  });

  it("joins a customer's waiting orders into one signal, before plain overdue ones", () => {
    const agenda = buildAgenda({
      overdue: [overdue("C-2", 5), overdue("C-4", 60)],
      queue: [
        order("C-2", "2026-12-04T13:30:00Z"),
        order("C-2", "2026-12-02T13:00:00Z"),
        order("C-5", "2026-12-03T13:00:00Z"),
      ],
    });
    expect(agenda.map((matter) => matter.customerCode)).toEqual([
      "C-2",
      "C-5",
      "C-4",
    ]);
    expect(agenda[0].signals).toEqual([
      expect.objectContaining({ kind: "overdue" }),
      expect.objectContaining({
        kind: "queue",
        orderCount: 2,
        oldestForwardedAt: Date.parse("2026-12-02T13:00:00Z"),
      }),
    ]);
    expect(agenda[0].signals[1]).not.toHaveProperty("totalCents");
    expect(agenda[1]).toMatchObject({ seller: "V004" });
  });

  it("keeps an order waiting for finance among the five ahead of many overdue customers", () => {
    const agenda = buildAgenda({
      overdue: [60, 50, 40, 30, 20, 10, 5].map((days, index) =>
        overdue(`C-${index}`, days),
      ),
      queue: [order("Q-1", "2026-12-04T13:30:00Z")],
    });
    expect(agenda.map((matter) => matter.customerCode)).toEqual([
      "Q-1",
      "C-0",
      "C-1",
      "C-2",
      "C-3",
    ]);
  });

  it("ranks every matter, so the count is taken before the cut", () => {
    const sources = {
      overdue: [3, 50, 9, 44, 1, 12, 30, 7].map((days, index) =>
        overdue(`C-${index}`, days),
      ),
    };
    const ranked = rankAgenda(sources);
    expect(ranked).toHaveLength(8);
    expect(buildAgenda(sources)).toEqual(ranked.slice(0, 5));
  });

  it("takes the seller of a contract from the other lists, or leaves it out", () => {
    const agenda = buildAgenda({
      contracts: [
        contract("C-1", "notice_overdue"),
        contract("C-2", "notice_overdue", "2026-11-10"),
      ],
      overdue: [overdue("C-1", 4, "Lívia Prado")],
    });
    expect(agenda[0]).toMatchObject({
      customerCode: "C-1",
      seller: "Lívia Prado",
    });
    expect(agenda[1]).not.toHaveProperty("seller");
  });

  it("returns nothing without signals", () => {
    expect(buildAgenda({ contracts: [contract("C-1", "on_track")] })).toEqual(
      [],
    );
  });
});

describe("signalSentence", () => {
  it("writes each signal from its data", () => {
    const [passed, near, late, waiting, many] = [
      ...buildAgenda({ contracts: [contract("C-1", "notice_overdue")] }),
      ...buildAgenda({
        contracts: [contract("C-2", "notify_by", "2026-12-20")],
      }),
      ...buildAgenda({ overdue: [overdue("C-3", 1)] }),
      ...buildAgenda({ queue: [order("C-4", "2026-12-02T13:00:00Z")] }),
      ...buildAgenda({
        queue: [
          order("C-5", "2026-12-02T02:00:00Z"),
          order("C-5", "2026-12-03T13:00:00Z"),
        ],
      }),
    ].map((matter) => {
      const sentence = signalSentence(matter.signals[0]);
      return {
        ...sentence,
        text: plain(sentence.text),
      };
    });

    expect(passed).toEqual({
      text: "O prazo para avisar sobre a renovação venceu em 09/11/2026. O contrato CT-C-1 termina em 09/01/2027.",
    });
    expect(near.text).toBe(
      "O prazo para avisar sobre a renovação vence em 20/12/2026. O contrato CT-C-2 termina em 09/01/2027.",
    );
    expect(late).toEqual({
      text: "Tem R$ 1.500,00 vencidos; o título mais antigo venceu há 1 dia.",
      detail: "2 títulos vencidos",
    });
    expect(waiting.text).toBe(
      "Um pedido de R$ 3.384,90 espera a decisão do financeiro desde 02/12.",
    );
    // 02:00 UTC is still 1 December in Recife.
    expect(many.text).toBe(
      "2 pedidos esperam a decisão do financeiro; o mais antigo desde 01/12.",
    );
  });
});

describe("talkMessage", () => {
  it("names only the company and the subjects, without amounts or numbers", () => {
    const [matter] = buildAgenda({
      contracts: [contract("C-1", "notice_overdue", "2026-11-09", "CF-2024")],
      overdue: [overdue("C-1", 79, "Lívia Prado")],
    }).map((entry) => ({ ...entry, companyName: "Elétrica Exemplo Ltda" }));
    const text = talkMessage({ ...matter, seller: "Lívia Prado" });

    expect(text).toBe(
      "Lívia Prado, sobre o cliente Elétrica Exemplo Ltda: o prazo para avisar sobre a renovação do contrato venceu e há pagamentos em atraso. Consegue falar com eles esta semana e me contar como foi?",
    );
    expect(text).not.toMatch(/R\$|\d/);
  });

  it("speaks of one or several waiting orders", () => {
    const one = buildAgenda({ queue: [order("C-4", "2026-12-02T13:00:00Z")] });
    expect(talkMessage({ ...one[0], seller: "V004" })).toContain(
      "há um pedido esperando a decisão do financeiro",
    );
    const two = buildAgenda({
      queue: [
        order("C-4", "2026-12-02T13:00:00Z"),
        order("C-4", "2026-12-03T13:00:00Z"),
      ],
    });
    expect(talkMessage({ ...two[0], seller: "V004" })).toContain(
      "há pedidos esperando a decisão do financeiro",
    );
  });

  it("joins three subjects with commas and e", () => {
    const [matter] = buildAgenda({
      contracts: [contract("C-1", "notify_by", "2026-12-20")],
      overdue: [overdue("C-1", 2)],
      queue: [order("C-1", "2026-12-02T13:00:00Z")],
    });
    expect(talkMessage({ ...matter, seller: "S" })).toContain(
      "está perto de vencer, há pagamentos em atraso e há um pedido esperando",
    );
  });

  it("builds a WhatsApp link without a phone number", () => {
    expect(whatsAppLink("Olá, tudo bem? 50% & mais")).toBe(
      "https://wa.me/?text=Ol%C3%A1%2C%20tudo%20bem%3F%2050%25%20%26%20mais",
    );
  });

  it("keeps working when an edited text holds a lone surrogate", () => {
    const lone = String.fromCharCode(0xd800);
    expect(() => encodeURIComponent(`a${lone}`)).toThrow(URIError);
    expect(whatsAppLink(`a${lone}`)).toBe("https://wa.me/?text=a%EF%BF%BD");
  });
});

describe("counts", () => {
  it("writes the subtitle only for open matters", () => {
    expect(openMattersSubtitle(0)).toBeUndefined();
    expect(openMattersSubtitle(1)).toBe("1 assunto pede a sua atenção.");
    expect(openMattersSubtitle(3)).toBe("3 assuntos pedem a sua atenção.");
  });

  it("says how many matters wait beyond the ones shown", () => {
    expect(shownOfTotal(5, 5)).toBeUndefined();
    expect(shownOfTotal(5, 31)).toBe("Os 5 mais urgentes de 31 assuntos.");
    expect(shownOfTotal(5, 6)).toBe("Os 5 mais urgentes de 6 assuntos.");
  });

  it("counts handled matters", () => {
    expect(handledCount(0, 5)).toBe("0 de 5 tratados");
    expect(handledCount(1, 1)).toBe("1 de 1 tratado");
  });
});

describe("weeklySummaryText", () => {
  const revenue = {
    week: { start: "2026-11-30", end: "2026-12-06" },
    previousWeek: { start: "2026-11-23", end: "2026-11-29" },
    totalCents: 1_000_000,
    previousTotalCents: 1_200_000,
    bySeller: [
      { seller: "Seller A", totalCents: 400_000, previousTotalCents: 0 },
      { seller: "Seller B", totalCents: 600_000, previousTotalCents: 0 },
    ],
    byState: [],
  };

  const plainSummary = (...args: Parameters<typeof weeklySummaryText>) =>
    plain(weeklySummaryText(...args));

  it("writes one line per block from the figures on screen", () => {
    expect(
      plainSummary({
        week: { start: "2026-11-30", revenue, band: "above" },
        overdue: {
          asOf: "2026-12-07",
          customers: [overdue("C-1", 4), overdue("C-2", 2)],
        },
        matterCount: 3,
      }),
    ).toBe(
      [
        "Semana de 30/11 a 06/12: faturamento de R$ 10.000,00 (−16,7% sobre a semana anterior), acima do normal. Seller B liderou com R$ 6.000,00.",
        "Hoje: 2 clientes com títulos vencidos (R$ 3.000,00).",
        "3 assuntos na pauta desta semana.",
      ].join("\n"),
    );
  });

  it("leaves out what did not load or does not apply", () => {
    expect(
      plainSummary({
        week: {
          start: "2026-11-30",
          revenue: { ...revenue, previousTotalCents: 0, bySeller: [] },
        },
        overdue: { asOf: "2026-12-07", customers: [] },
        matterCount: 0,
      }),
    ).toBe(
      [
        "Semana de 30/11 a 06/12: faturamento de R$ 10.000,00.",
        "Hoje: nenhum cliente com títulos vencidos.",
        "Nenhum assunto na pauta desta semana.",
      ].join("\n"),
    );
    expect(
      plainSummary({
        overdue: { asOf: "2026-12-07", customers: [overdue("C-1", 4)] },
        matterCount: 1,
      }),
    ).toBe(
      "Hoje: 1 cliente com títulos vencidos (R$ 1.500,00).\n1 assunto na pauta desta semana.",
    );
  });
});
