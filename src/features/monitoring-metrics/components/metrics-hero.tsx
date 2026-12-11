import { Icon } from "@/shared/ui/icon";

import {
  formatShare,
  measuredSinceText,
  reasonText,
} from "../lib/metric-format";
import {
  buildInsight,
  formatCount,
  formatPointsDelta,
  monthsWithShare,
  totalsOf,
} from "../lib/metric-insights";
import type { MonitoringMetrics } from "../types/monitoring-metrics";

function Support({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="mt-support">
      <dt>{label}</dt>
      <dd>{value}</dd>
      {/* A list of terms holds only dt and dd: the note is a second dd. */}
      <dd className="mt-support-note">{note}</dd>
    </div>
  );
}

/**
 * The one figure a manager reads first (the portal's share of ERP orders),
 * its change since the month before, one sentence about it, and three
 * supporting numbers.
 */
export function MetricsHero({ metrics }: { metrics: MonitoringMetrics }) {
  const totals = totalsOf(metrics.months);
  const shares = monthsWithShare(metrics.months);
  const latest = shares.at(-1);
  const before = shares.at(-2);
  const lastShare = [...metrics.months]
    .sort((a, b) => a.month.localeCompare(b.month))
    .reverse()
    .find((entry) => entry.portalShare !== null)?.portalShare;
  const direction =
    latest && before
      ? latest.basisPoints > before.basisPoints
        ? "up"
        : latest.basisPoints < before.basisPoints
          ? "down"
          : "flat"
      : null;
  const insight = buildInsight(metrics);
  const decided = totals.decidedOrders;

  return (
    <section aria-labelledby="mt-hero-title" className="mt-card mt-hero">
      <div className="mt-hero-main">
        <h2 id="mt-hero-title" className="mt-label">
          Participação do portal
        </h2>
        <p className={`mt-hero-value${latest ? "" : "mt-hero-value-empty"}`}>
          {latest ? formatShare(latest.basisPoints) : "Indisponível"}
        </p>
        {latest && before && direction ? (
          <p className={`mt-delta mt-delta-${direction}`}>
            <Icon
              name={
                direction === "up"
                  ? "chevron-up"
                  : direction === "down"
                    ? "chevron-down"
                    : "dot"
              }
              size={16}
            />
            {formatPointsDelta(latest.basisPoints, before.basisPoints)} vs. mês
            anterior
          </p>
        ) : null}
        <p className="mt-insight">
          {latest
            ? insight
            : lastShare?.reason
              ? reasonText(
                  lastShare.reason,
                  metrics.measuredSince.erpOrderCount,
                )
              : (insight ?? measuredSinceText(metrics.measuredSince.orders))}
        </p>
      </div>
      <dl className="mt-supports">
        <Support
          label="Pedidos pelo portal"
          value={
            totals.monthsWithPortal ? formatCount(totals.portalOrders) : "—"
          }
          note={totals.monthsWithPortal ? "no período" : "sem medição"}
        />
        <Support
          label="Barrados pelo crédito"
          value={totals.hasCredit ? formatCount(totals.blockedOrders) : "—"}
          note={
            totals.hasCredit
              ? `${formatCount(decided)} ${decided === 1 ? "decidido" : "decididos"}`
              : "sem medição"
          }
        />
        <Support
          label="Aguardando o financeiro"
          value={formatCount(metrics.pendingFinanceNow)}
          note={
            metrics.pendingFinanceNow === 1 ? "pedido, agora" : "pedidos, agora"
          }
        />
      </dl>
    </section>
  );
}
