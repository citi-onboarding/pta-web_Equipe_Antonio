import { useId, useMemo, useState } from "react";

import { daysBetween, formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { moneyGlow } from "@/shared/lib/money-glow";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";

import type { CustomerHistory } from "../lib/history";
import {
  nextVisible,
  orderTitles,
  remainingTitles,
  TITLES_FIRST,
} from "../lib/history-actions";

export function OpenTitlesCard({ history }: { history: CustomerHistory }) {
  const [visible, setVisible] = useState(TITLES_FIRST);
  const listId = useId();
  const titles = useMemo(
    () => orderTitles(history.openTitles),
    [history.openTitles],
  );
  if (titles.length === 0) return null;
  const total = titles.reduce((sum, { cents }) => sum + cents, 0);
  const largest = Math.max(1, ...titles.map(({ cents }) => cents));
  const shown = titles.slice(0, visible);
  const remaining = remainingTitles(visible, titles.length);
  return (
    <Card
      title="Títulos em aberto"
      action={
        <p className="text-ink-muted text-caption">
          {`${titles.length} ${titles.length === 1 ? "título" : "títulos"} · `}
          <span className="text-ink font-semibold tabular-nums">
            {formatCents(total)}
          </span>
        </p>
      }
    >
      <ul id={listId}>
        {shown.map((title) => {
          const days = daysBetween(title.dueOn, history.asOf);
          return (
            <li
              key={title.number}
              className="border-line flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t py-3 first:border-t-0 first:pt-0"
            >
              <div className="min-w-0">
                <p className="font-semibold">
                  Título <span className="tabular-nums">{title.number}</span>
                </p>
                <p className="text-ink-muted text-caption">
                  Vence em {formatCivilDate(title.dueOn)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {title.state === "overdue" ? (
                  <StatusChip
                    tone="bad"
                    label={`Vencido há ${days} ${days === 1 ? "dia" : "dias"}`}
                  />
                ) : (
                  <StatusChip tone="neutral" label="A vencer" />
                )}
                <span
                  className={`min-w-28 text-right font-bold tabular-nums ${title.state === "overdue" ? "text-bad" : "text-azul"}`}
                  style={moneyGlow(
                    title.cents / largest,
                    0.6,
                    title.state === "overdue" ? "red" : "blue",
                  )}
                >
                  {formatCents(title.cents)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {titles.length > TITLES_FIRST ? (
        <div className="border-line mt-3 grid gap-2 border-t pt-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
          {remaining > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              aria-expanded={false}
              aria-controls={listId}
              onClick={() => setVisible(nextVisible(visible, titles.length))}
            >
              <Icon name="chevron-down" />
              Ver mais
              <span className="bg-azul-bg text-azul rounded-full px-2 text-xs font-bold tabular-nums">
                {`${remaining} restantes`}
              </span>
            </Button>
          ) : null}
          {visible > TITLES_FIRST ? (
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              aria-expanded={true}
              aria-controls={listId}
              onClick={() => setVisible(TITLES_FIRST)}
            >
              <Icon name="chevron-up" />
              Mostrar menos
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
