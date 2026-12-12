import { describe, expect, it } from "vitest";

import type { Boleto } from "./history";
import {
  nextVisible,
  orderTitles,
  remainingTitles,
  resolveBackTarget,
  sellerMessage,
  whatsAppWebLink,
} from "./history-actions";

const paths = {
  risk: "/clientes-em-risco",
  overdue: "/clientes-em-atraso",
  customers: "/clientes",
};

describe("resolveBackTarget", () => {
  it("goes back to the risk list", () => {
    expect(resolveBackTarget({ from: "risk" }, "C1", paths)).toMatchObject({
      to: "/clientes-em-risco",
      label: "Clientes em risco",
    });
  });
  it("goes back to the overdue list", () => {
    expect(resolveBackTarget({ from: "overdue" }, "C1", paths)).toMatchObject({
      to: "/clientes-em-atraso",
      label: "Clientes em atraso",
      origin: "overdue",
    });
  });
  it("goes to the ficha from the ficha and on direct access", () => {
    for (const state of [{ from: "customer" }, null, undefined, {}]) {
      expect(resolveBackTarget(state, "A B", paths)).toMatchObject({
        to: "/clientes/A%20B",
        label: "Ficha do cliente",
      });
    }
  });
});

describe("sellerMessage", () => {
  it("uses the days and the overdue amount", () => {
    const text = sellerMessage({
      seller: "Maria Souza",
      company: "Mercado Sol",
      daysSincePurchase: 12,
      overdueCents: 150_000,
      overdueCount: 2,
    });
    expect(text).toContain("Olá, Maria!");
    expect(text).toContain("há 12 dias sem comprar");
    expect(text).toContain("2 boletos vencidos");
  });
  it("leaves out what is unknown", () => {
    const text = sellerMessage({
      seller: "Ana",
      company: "Loja X",
      daysSincePurchase: null,
      overdueCents: 0,
      overdueCount: 0,
    });
    expect(text).toContain("Loja X");
    expect(text).not.toContain("dias");
    expect(text).not.toContain("vencido");
  });
  it("builds the WhatsApp Web link", () => {
    expect(whatsAppWebLink("a b&")).toBe(
      "https://web.whatsapp.com/send?text=a%20b%26",
    );
  });
});

describe("titles paging", () => {
  const boleto = (number: number, dueOn: string, state: Boleto["state"]) => ({
    number,
    dueOn,
    cents: 1,
    state,
  });
  it("orders overdue first", () => {
    const sorted = orderTitles([
      boleto(1, "2026-12-20", "open"),
      boleto(2, "2026-11-01", "overdue"),
    ]);
    expect(sorted.map(({ number }) => number)).toEqual([2, 1]);
  });
  it("steps by 10 up to the total", () => {
    expect(nextVisible(5, 30)).toBe(15);
    expect(nextVisible(25, 30)).toBe(30);
    expect(remainingTitles(5, 30)).toBe(25);
    expect(remainingTitles(30, 30)).toBe(0);
  });
});
