import { formatCents } from "@/shared/lib/currency";

import type { Boleto } from "./history";

export type HistoryOrigin = "risk" | "overdue" | "customer";

/** Reads the `from` of the router state; anything unknown is the ficha. */
export function historyOrigin(state: unknown): HistoryOrigin {
  const from = (state as { from?: unknown } | null)?.from;
  return from === "risk" || from === "overdue" ? from : "customer";
}

/** Where `Voltar` goes: the list the history was opened from, or the ficha. */
export function resolveBackTarget(
  state: unknown,
  code: string,
  paths: { risk: string; overdue: string; customers: string },
): { to: string; label: string; origin: HistoryOrigin } {
  const origin = historyOrigin(state);
  if (origin === "risk")
    return { to: paths.risk, label: "Clientes em risco", origin };
  if (origin === "overdue")
    return { to: paths.overdue, label: "Clientes em atraso", origin };
  return {
    to: `${paths.customers}/${encodeURIComponent(code)}`,
    label: "Ficha do cliente",
    origin,
  };
}

export function firstName(full: string): string {
  return full.trim().split(/\s+/)[0] ?? "";
}

/** The text for the seller, from the manager. Only facts the page holds. */
export function sellerMessage(input: {
  seller: string;
  company: string;
  daysSincePurchase: number | null;
  overdueCents: number;
  overdueCount: number;
}): string {
  const { company, daysSincePurchase, overdueCents, overdueCount } = input;
  const facts: string[] = [];
  if (daysSincePurchase !== null && daysSincePurchase > 0) {
    facts.push(
      `está há ${daysSincePurchase} ${daysSincePurchase === 1 ? "dia" : "dias"} sem comprar`,
    );
  }
  if (overdueCount > 0) {
    facts.push(
      `tem ${formatCents(overdueCents)} em ${overdueCount === 1 ? "1 boleto vencido" : `${overdueCount} boletos vencidos`}`,
    );
  }
  const subject =
    facts.length === 0
      ? `queria falar sobre ${company}`
      : `notei que ${company} ${facts.join(" e ")}`;
  return `Olá, ${firstName(input.seller)}! Aqui é da DistriLux. ${subject.charAt(0).toUpperCase()}${subject.slice(1)}. Podemos conversar sobre como retomar o contato com eles?`;
}

/** WhatsApp Web with the text and no recipient. */
export function whatsAppWebLink(text: string): string {
  return `https://web.whatsapp.com/send?text=${encodeURIComponent(text.toWellFormed())}`;
}

export const TITLES_FIRST = 5;
export const TITLES_STEP = 10;

/** Overdue first, then the ones to come, each by due date. */
export function orderTitles(titles: readonly Boleto[]): Boleto[] {
  const rank = (title: Boleto) => (title.state === "overdue" ? 0 : 1);
  return [...titles].sort(
    (a, b) => rank(a) - rank(b) || a.dueOn.localeCompare(b.dueOn),
  );
}

/** How many titles show after `Ver mais`. */
export function nextVisible(visible: number, total: number): number {
  return Math.min(total, visible + TITLES_STEP);
}

export function remainingTitles(visible: number, total: number): number {
  return Math.max(0, total - visible);
}
