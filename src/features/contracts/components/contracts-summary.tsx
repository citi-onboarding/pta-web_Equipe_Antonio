import type { IconName } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";
import type { StatusTone } from "@/shared/ui/status-chip";

import type { SituationFilter } from "../lib/contract-view";
import type { ContractList, ContractSituation } from "../types/contracts";

type Card = {
  label: string;
  tone: StatusTone;
  icon: IconName;
  /** Whether the card stays with no contract in its situation. */
  alwaysShown: boolean;
};

// One card per situation, so a new situation does not compile without its
// card; a later situation can set `alwaysShown: false` to appear only when
// some contract is in it. Same order, icons and colors as the situations in
// the table. The period of "em breve" is set on the server, so the card does
// not name it.
const cards = {
  notice_overdue: {
    label: "Prazo de aviso vencido",
    tone: "bad",
    icon: "alert",
    alwaysShown: true,
  },
  notify_by: {
    label: "Avisar em breve",
    tone: "warn",
    icon: "clock",
    alwaysShown: true,
  },
  on_track: { label: "Em dia", tone: "ok", icon: "check", alwaysShown: true },
  expired: {
    label: "Vencido",
    tone: "neutral",
    icon: "cross",
    alwaysShown: true,
  },
  renewed_automatically: {
    label: "Renovado automaticamente",
    tone: "neutral",
    icon: "sync",
    alwaysShown: false,
  },
} as const satisfies Record<ContractSituation, Card>;

const cardClass = "ct-card";
const countClass = "ct-card-count";

/** How many contracts are in each situation, as the server sent it. */
export function ContractsSummary({
  list,
  selected = "all",
  onSelect,
}: {
  list: ContractList;
  /** The situation the table is filtered by. */
  selected?: SituationFilter;
  /** Makes each card a toggle that filters the table by its situation. */
  onSelect?: (situation: SituationFilter) => void;
}) {
  if (list.contracts.length === 0) return null;
  const counts = new Map<ContractSituation, number>();
  for (const { situation } of list.contracts)
    counts.set(situation, (counts.get(situation) ?? 0) + 1);
  const shown = (Object.keys(cards) as ContractSituation[]).flatMap(
    (situation) => {
      const count = counts.get(situation) ?? 0;
      const card: Card = cards[situation];
      return card.alwaysShown || count > 0 ? [{ situation, count, card }] : [];
    },
  );
  return (
    <div className="ct-cards-wrap">
      <ul aria-label="Contratos por situação" className="ct-cards">
        {shown.map(({ situation, count, card: { label, tone, icon } }) => (
          <li key={situation} className="ct-cards-item">
            {onSelect ? (
              <button
                type="button"
                aria-pressed={selected === situation}
                onClick={() =>
                  onSelect(selected === situation ? "all" : situation)
                }
                className={cardClass + " ui-interactive"}
              >
                <StatusChip tone={tone} icon={icon} label={label} />
                <span className={countClass}>{count}</span>
              </button>
            ) : (
              <div className={cardClass}>
                <StatusChip tone={tone} icon={icon} label={label} />
                <span className={countClass}>{count}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
