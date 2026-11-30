import { describe, expect, it } from "vitest";

import { describeWeeklyChange } from "../lib/weekly-change";

const NBSP = " ";
const MINUS = "−";

describe("describeWeeklyChange", () => {
  it("shows a rise with an up arrow, a signed percentage, and the difference", () => {
    const change = describeWeeklyChange(18_450_000, 16_120_000);

    expect(change.text).toBe(`▲ +14,5% · +R$${NBSP}23.300,00`);
    expect(change.accessibleLabel).toMatch(/^Alta de 14,5%/);
  });

  it("shows a fall with a down arrow and minus signs", () => {
    const change = describeWeeklyChange(2_903_250, 3_000_000);

    expect(change.text).toBe(`▼ ${MINUS}3,2% · ${MINUS}R$${NBSP}967,50`);
    expect(change.accessibleLabel).toMatch(/^Queda de 3,2%/);
  });

  it("rounds exact halves away from zero in both directions", () => {
    expect(describeWeeklyChange(10_025, 10_000).text).toBe(
      `▲ +0,3% · +R$${NBSP}0,25`,
    );
    expect(describeWeeklyChange(9_975, 10_000).text).toBe(
      `▼ ${MINUS}0,3% · ${MINUS}R$${NBSP}0,25`,
    );
  });

  it("shows no change when the difference is zero cents", () => {
    const change = describeWeeklyChange(500_000, 500_000);

    expect(change.text).toBe("■ 0,0% · sem variação");
    expect(change.accessibleLabel).toMatch(/^Sem variação/);
  });

  it("follows the sign of the difference when the percentage rounds to zero", () => {
    const change = describeWeeklyChange(10_000_100, 10_000_000);

    expect(change.text).toBe(`▲ +0,0% · +R$${NBSP}1,00`);
    expect(change.accessibleLabel).toMatch(/^Alta de 0,0%/);
  });

  it("says there was no revenue in the previous week instead of dividing by zero", () => {
    for (const total of [125_000, 0]) {
      const change = describeWeeklyChange(total, 0);

      expect(change.text).toBe("sem faturamento na semana anterior");
      expect(change.accessibleLabel).not.toMatch(/Infinity|NaN|%/);
    }
  });

  it("groups thousands in large percentages", () => {
    expect(describeWeeklyChange(1_235_500, 1_000).text).toBe(
      `▲ +123.450,0% · +R$${NBSP}12.345,00`,
    );
  });
});
