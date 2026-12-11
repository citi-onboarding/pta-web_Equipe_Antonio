import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

import { barPercent } from "../lib/chart-scale";
import { formatShare } from "../lib/metric-format";
import { formatCount } from "../lib/metric-insights";
import { monthLabel } from "../lib/month-range";
import type { MonitoringMetrics } from "../types/monitoring-metrics";

/** `nov/2026` as `nov`, and the year below for the first month and each January. */
function shortLabel(month: string, first: boolean) {
  const [year, number] = month.split("-");
  const name = monthLabel(month).slice(0, 3);
  return { name, year: first || number === "01" ? year : null };
}

/**
 * The portal's share of ERP orders, one column per month. The latest month is
 * the strong one. A month without a share is a quiet placeholder, never a zero.
 * Text is HTML at real size; the tooltip is CSS-only (hover and focus).
 */
export function PortalAdoptionChart({
  metrics,
}: {
  metrics: MonitoringMetrics;
}) {
  const months = [...metrics.months].sort((a, b) =>
    a.month.localeCompare(b.month),
  );
  const highest = Math.max(
    0,
    ...months.map((entry) => entry.portalShare?.shareBasisPoints ?? 0),
  );
  const axisMax = Math.max(10, Math.ceil(highest / 1000) * 10);
  const scroller = useRef<HTMLDivElement>(null);
  const measured = months.some((entry) => entry.portalShare !== null);

  // On a narrow screen the latest month is the one that matters: start there.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollLeft = element.scrollWidth;
  }, [months.length]);

  return (
    <section aria-labelledby="mt-chart-title" className="mt-card">
      <h2 id="mt-chart-title" className="mt-title">
        Adoção do portal por mês
      </h2>
      <p className="mt-quiet mt-chart-sub">
        Participação do portal nos pedidos do ERP.
      </p>
      {!measured ? (
        <p className="mt-quiet mt-chart-empty">
          Nenhum pedido do portal foi medido neste período.
        </p>
      ) : (
        <div className="mt-chart-scroll" ref={scroller}>
          <ul className="mt-cols">
            {months.map((entry, index) => {
              const share = entry.portalShare;
              const basis = share?.shareBasisPoints ?? null;
              const percent = basis === null ? null : basis / 100;
              const last = index === months.length - 1;
              const label = shortLabel(entry.month, index === 0);
              const edge =
                index === 0
                  ? "mt-tip-start"
                  : last && months.length > 2
                    ? "mt-tip-end"
                    : "";
              return (
                <li
                  key={entry.month}
                  className={`mt-col mt-rise${last ? "mt-col-now" : ""}`}
                  style={{ "--mt-i": index } as CSSProperties}
                  tabIndex={0}
                >
                  <div className="mt-col-plot">
                    {percent === null ? (
                      <span className="mt-col-stub">
                        <span className="mt-col-value">—</span>
                      </span>
                    ) : (
                      <div
                        className="mt-bar"
                        style={{
                          height: `${barPercent(percent, axisMax)}%`,
                        }}
                      >
                        <span className="mt-col-value">
                          {formatShare(basis ?? 0)}
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="mt-col-label">
                    {label.name}
                    {label.year ? <small>{label.year}</small> : null}
                  </span>
                  <div className={`mt-tip ${edge}`} role="presentation">
                    <p className="mt-tip-title">{monthLabel(entry.month)}</p>
                    <p>
                      {share === null
                        ? "Sem medição"
                        : basis === null
                          ? `${formatCount(share.portalOrders)} pedidos`
                          : formatShare(basis)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {measured ? (
        <p className="mt-quiet mt-chart-note">
          — mês sem medição ou sem o total do ERP.
        </p>
      ) : null}
      <div className="sr-only">
        <table>
          <caption>Pedidos do portal e do ERP por mês</caption>
          <thead>
            <tr>
              <th scope="col">Mês</th>
              <th scope="col">Pedidos do portal</th>
              <th scope="col">Pedidos do ERP</th>
              <th scope="col">Participação</th>
            </tr>
          </thead>
          <tbody>
            {months.map((entry) => (
              <tr key={entry.month}>
                <th scope="row">{monthLabel(entry.month)}</th>
                <td>
                  {entry.portalShare
                    ? formatCount(entry.portalShare.portalOrders)
                    : "sem medição"}
                </td>
                <td>
                  {entry.portalShare?.erpOrders == null
                    ? "não contado"
                    : formatCount(entry.portalShare.erpOrders)}
                </td>
                <td>
                  {entry.portalShare?.shareBasisPoints == null
                    ? "indisponível"
                    : formatShare(entry.portalShare.shareBasisPoints)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
