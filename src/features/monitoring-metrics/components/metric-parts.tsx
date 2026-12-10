import type { ReactNode } from "react";

import { measuredSinceText } from "../lib/metric-format";

/** A label and its figure on one row, with tabular digits. */
export function Figure({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-muted text-sm">{label}</dt>
      <dd className="font-display text-lg font-bold tabular-nums">{value}</dd>
    </div>
  );
}

/** A block before its source was measured: told apart from a zero. */
export function NotMeasured({ since }: { since: string | null }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-display font-semibold">Sem medição neste mês</p>
      <p className="text-ink-muted text-sm">{measuredSinceText(since)}</p>
    </div>
  );
}
