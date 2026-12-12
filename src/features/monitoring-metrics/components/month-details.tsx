import { formatShare } from "../lib/metric-format";
import { formatCount } from "../lib/metric-insights";
import { monthLabel } from "../lib/month-range";
import type { MonitoringMonth } from "../types/monitoring-metrics";

const dash = "—";

/** A closed disclosure with one small table row per month, newest first. */
export function MonthDetails({ months }: { months: MonitoringMonth[] }) {
  const rows = months
    .filter(
      (entry) =>
        entry.portalShare ??
        entry.credit ??
        entry.churnContacts ??
        entry.triageCorrections,
    )
    .sort((a, b) => b.month.localeCompare(a.month));
  if (rows.length === 0) return null;
  return (
    <details className="mt-details">
      <summary>
        Detalhe por mês
        <span className="mt-chev" aria-hidden="true" />
      </summary>
      <div className="mt-table-scroll">
        <table className="mt-table">
          <caption className="sr-only">Resumo mês a mês</caption>
          <thead>
            <tr>
              <th scope="col">Mês</th>
              <th scope="col">Pedidos pelo portal</th>
              <th scope="col">Participação</th>
              <th scope="col">Barrados pelo crédito</th>
              <th scope="col">Clientes contatados</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <tr key={entry.month}>
                <th scope="row">
                  {monthLabel(entry.month)}
                  {entry.coverage === "partial" ? (
                    <small> em andamento</small>
                  ) : null}
                </th>
                <td>
                  {entry.portalShare
                    ? formatCount(entry.portalShare.portalOrders)
                    : dash}
                </td>
                <td>
                  {entry.portalShare?.shareBasisPoints == null
                    ? dash
                    : formatShare(entry.portalShare.shareBasisPoints)}
                </td>
                <td>
                  {entry.credit
                    ? formatCount(entry.credit.blockedOrders)
                    : dash}
                </td>
                <td>
                  {entry.churnContacts
                    ? formatCount(entry.churnContacts.contactedCustomers)
                    : dash}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
