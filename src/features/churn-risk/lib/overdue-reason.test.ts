import { describe, expect, it } from "vitest";

import {
  buildOverdueReason,
  usualPurchaseInterval,
  weeklyRevenueAtStake,
} from "./overdue-reason";

describe("usualPurchaseInterval", () => {
  it("uses the median gap between distinct purchase days", () => {
    expect(
      usualPurchaseInterval(
        ["2026-10-01", "2026-10-07", "2026-10-07", "2026-10-13", "2026-10-31"],
        "2026-12-01",
      ),
    ).toBe(6);
  });

  it("returns null with fewer than 3 distinct purchases", () => {
    expect(
      usualPurchaseInterval(["2026-10-01", "2026-10-07"], "2026-12-01"),
    ).toBeNull();
  });

  it("ignores purchases after today", () => {
    expect(
      usualPurchaseInterval(
        ["2026-10-01", "2026-10-07", "2027-01-01"],
        "2026-12-01",
      ),
    ).toBeNull();
  });
});

describe("weeklyRevenueAtStake", () => {
  it("divides 12-month revenue by 52 weeks, rounded to hundreds", () => {
    expect(weeklyRevenueAtStake(21373375)).toBe(4100);
  });

  it("returns null when the weekly amount is under R$ 100", () => {
    expect(weeklyRevenueAtStake(100000)).toBeNull();
  });
});

describe("buildOverdueReason", () => {
  const base = {
    revenue12mCents: 21373375,
    lastPurchaseLabel: "01/11/2026",
  };

  it("builds an impactful high-risk reason from the customer rhythm", () => {
    expect(
      buildOverdueReason({
        ...base,
        daysSince: 32,
        intervalDays: 6,
        band: "high",
      }),
    ).toEqual({
      headline: "Há 32 dias sem pedir — 5 ciclos de atraso",
      details: [
        "Costumava comprar a cada 6 dias e deixou de comprar quando faturava R$ 213.734 em 12 meses.",
        "Cada semana parada custa cerca de R$ 4.100 em vendas que não voltam.",
      ],
    });
  });

  it("softens the wording for medium risk and uses the singular", () => {
    const reason = buildOverdueReason({
      ...base,
      daysSince: 10,
      intervalDays: 7,
      band: "medium",
    });
    expect(reason.headline).toBe("Há 10 dias sem pedir — 1 ciclo de atraso");
    expect(reason.details[1]).toBe(
      "Ainda há tempo: cada semana sem pedido põe em jogo cerca de R$ 4.100.",
    );
  });

  it("falls back to days, last purchase and revenue when the rhythm is unknown", () => {
    const reason = buildOverdueReason({
      ...base,
      daysSince: 40,
      intervalDays: null,
      band: "high",
    });
    expect(reason.headline).toBe("Há 40 dias sem pedir");
    expect(reason.details).toEqual([
      "Última compra em 01/11/2026; R$ 213.734 faturados em 12 meses.",
      "Cada semana parada custa cerca de R$ 4.100 em vendas que não voltam.",
    ]);
  });

  it("always gives a headline and a line, even without revenue or purchase", () => {
    const reason = buildOverdueReason({
      daysSince: null,
      intervalDays: null,
      revenue12mCents: 0,
      band: "medium",
      lastPurchaseLabel: null,
    });
    expect(reason.headline).toBe("Sem nenhuma compra registrada");
    expect(reason.details).toEqual([
      "Um contato agora ainda evita que o silêncio vire perda.",
    ]);
  });
});
