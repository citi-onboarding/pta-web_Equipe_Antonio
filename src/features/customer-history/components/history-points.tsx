import type { ReactNode } from "react";

import { formatCents } from "@/shared/lib/currency";

import type { CustomerHistory } from "../lib/history";

type Point = { key: string; label: string; dot: string; body: ReactNode };

function points(history: CustomerHistory, showStanding: boolean): Point[] {
  const result: Point[] = [];
  const { daysSincePurchase, usualIntervalDays } = history;
  if (daysSincePurchase !== null) {
    result.push({
      key: "rhythm",
      label: "Ritmo:",
      dot: "bg-warn",
      body: (
        <>
          {daysSincePurchase === 0
            ? "comprou hoje"
            : `está há ${daysSincePurchase} ${daysSincePurchase === 1 ? "dia" : "dias"} sem comprar`}
          {usualIntervalDays
            ? `; costumava comprar a cada ${usualIntervalDays} dias.`
            : "."}
        </>
      ),
    });
  }
  const { paidRecent, overdueCount } = history;
  if (showStanding && (overdueCount > 0 || paidRecent.total > 0)) {
    const days = history.oldestOverdueDays;
    result.push({
      key: "boletos",
      label: "Boletos:",
      dot: "bg-bad",
      body: (
        <>
          {overdueCount > 0
            ? `${formatCents(history.overdueCents)} vencidos; o mais antigo venceu há ${days} ${days === 1 ? "dia" : "dias"}.`
            : "nenhum boleto vencido."}
          {paidRecent.total > 0
            ? ` Pagou ${paidRecent.late} de ${paidRecent.total} boletos com atraso em seis meses.`
            : ""}
        </>
      ),
    });
  }
  if (history.last90Cents > history.prev90Cents && history.prev90Cents > 0) {
    result.push({
      key: "favor",
      label: "A favor:",
      dot: "bg-ok",
      body: `comprou mais nos últimos 90 dias (${formatCents(history.last90Cents)}) do que nos 90 anteriores (${formatCents(history.prev90Cents)}).`,
    });
  }
  return result;
}

export function HistoryPoints({
  history,
  showStanding,
}: {
  history: CustomerHistory;
  /** False for a former seller: no overdue total or late payments. */
  showStanding: boolean;
}) {
  const items = points(history, showStanding);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="history-points-title" className="grid gap-3">
      <h2
        id="history-points-title"
        className="font-display text-ink text-lg leading-7 font-bold"
      >
        Os pontos ligados
      </h2>
      <ul className="grid gap-2">
        {items.map(({ key, label, dot, body }) => (
          <li key={key} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className={`${dot} mt-2.5 size-2.5 shrink-0 rounded-full`}
            />
            <p>
              <strong className="font-semibold">{label}</strong> {body}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
