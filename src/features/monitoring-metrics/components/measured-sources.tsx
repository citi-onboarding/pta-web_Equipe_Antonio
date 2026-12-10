import type { MeasuredSince } from "../types/monitoring-metrics";

const sources = [
  ["orders", "pedidos"],
  ["erpOrderCount", "total do ERP"],
  ["orderImports", "importações de PDF"],
  ["contractCorrections", "correções de contrato"],
  ["churnContacts", "contatos"],
] as const satisfies readonly (readonly [keyof MeasuredSince, string])[];

/** `2026-11-20` as `20/11/2026`. */
function dayText(day: string): string {
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
}

/**
 * Since when each source is measured, so a figure for a month in which a source
 * began is read as partial. No past is reconstructed.
 */
export function MeasuredSources({
  measuredSince,
}: {
  measuredSince: MeasuredSince;
}) {
  const parts = sources.map(([key, label]) => {
    const since = measuredSince[key];
    return `${label} ${since === null ? "ainda sem medição" : dayText(since)}`;
  });
  return (
    <p className="text-ink-muted text-sm">
      {`Fontes medidas desde: ${parts.join(" · ")}`}
    </p>
  );
}
