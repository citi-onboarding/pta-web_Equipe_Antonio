import { formatCents } from "@/shared/lib/currency";
import { moneyGlow } from "@/shared/lib/money-glow";

import { lateAfterDays, type QueueTotals } from "../lib/finance-queue-view";
import { waitingLabel } from "../lib/waiting-time";

function plural(amount: number, one: string, many: string) {
  return `${amount} ${amount === 1 ? one : many}`;
}

function Tile({
  label,
  tone,
  children,
  note,
}: {
  label: string;
  tone?: "bad";
  children: React.ReactNode;
  note: string;
}) {
  return (
    <div className="fq-tile" data-tone={tone}>
      <p className="text-ink-muted text-caption font-medium">{label}</p>
      {children}
      <p className="text-ink-muted text-caption min-w-0 break-words">{note}</p>
    </div>
  );
}

/** Four small figures above the queue. */
export function FinanceQueueSummary({
  totals,
  decided,
  now,
}: {
  totals: QueueTotals;
  /** Decisions made on this page since it opened. */
  decided: { approved: number; rejected: number };
  now: Date;
}) {
  const { oldest } = totals;
  const figure =
    "font-display text-xl sm:text-2xl leading-tight font-extrabold tabular-nums";
  return (
    <section aria-label="Resumo da fila" className="fq-tiles">
      <Tile
        label="Na fila"
        note={
          totals.late > 0
            ? `${plural(totals.late, "parado", "parados")} há ${lateAfterDays}+ dias`
            : "Nenhum parado há muito tempo"
        }
      >
        <p className={`${figure} text-ink`}>{totals.count}</p>
      </Tile>
      <Tile
        label="Acima do limite"
        note={`${plural(totals.board, "pedido precisa", "pedidos precisam")} da diretoria`}
      >
        <p
          className={`${figure} ${totals.excessCents > 0 ? "text-bad" : "text-ink"}`}
          style={
            totals.excessCents > 0 ? moneyGlow(0.8, 0.6, "red") : undefined
          }
        >
          {formatCents(totals.excessCents)}
        </p>
      </Tile>
      <Tile
        label="Espera mais longa"
        note={
          oldest ? `Pedido de ${oldest.customer.companyName}` : "Sem pedidos"
        }
      >
        <p className={`${figure} ${totals.late > 0 ? "text-bad" : "text-ink"}`}>
          {oldest
            ? waitingLabel(oldest.forwardedAt, now).replace("há ", "")
            : "—"}
        </p>
      </Tile>
      <Tile label="Decididos agora" note="aprovados / recusados nesta visita">
        <p className={figure}>
          <span className="sr-only">Aprovados </span>
          <span className="text-ok">{decided.approved}</span>
          <span
            className="text-ink-muted mx-1.5 font-medium"
            aria-hidden="true"
          >
            /
          </span>
          <span className="sr-only">recusados </span>
          <span className="text-bad">{decided.rejected}</span>
        </p>
      </Tile>
    </section>
  );
}
