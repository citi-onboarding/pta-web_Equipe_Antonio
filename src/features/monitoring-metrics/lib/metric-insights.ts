import type {
  MonitoringMetrics,
  MonitoringMonth,
} from "../types/monitoring-metrics";
import { formatShare } from "./metric-format";
import { monthLabel } from "./month-range";

const integer = new Intl.NumberFormat("pt-BR");
const oneDecimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function formatCount(value: number): string {
  return integer.format(value);
}

/** `part` of `whole` as basis points (5000 is 50%), or null with nothing to divide. */
export function ratioBasisPoints(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 10_000) : null;
}

/** `part` of `whole` as `50%`, or null when `whole` is zero. */
export function formatRatio(part: number, whole: number): string | null {
  const basis = ratioBasisPoints(part, whole);
  return basis === null ? null : `${Math.round(basis / 100)}%`;
}

/** A change in percentage points, signed: `+8 pp`, `−3 pp`, `0 pp`. */
export function formatPointsDelta(currentBp: number, previousBp: number) {
  const points = Math.round(((currentBp - previousBp) / 100) * 10) / 10;
  if (points === 0) return "0 pp";
  const sign = points > 0 ? "+" : "−";
  return `${sign}${oneDecimal.format(Math.abs(points))} pp`;
}

export type MonthShare = { month: string; basisPoints: number };

/** The months, oldest first, that have a share the server could compute. */
export function monthsWithShare(months: MonitoringMonth[]): MonthShare[] {
  return [...months]
    .sort((a, b) => a.month.localeCompare(b.month))
    .flatMap((entry) =>
      entry.portalShare?.shareBasisPoints == null
        ? []
        : [
            {
              month: entry.month,
              basisPoints: entry.portalShare.shareBasisPoints,
            },
          ],
    );
}

export type PeriodTotals = {
  portalOrders: number;
  monthsWithPortal: number;
  blockedOrders: number;
  decidedOrders: number;
  approved: number;
  rejected: number;
  approvedByFinance: number;
  rejectedByFinance: number;
  approvedByManager: number;
  rejectedByManager: number;
  contacted: number;
  returned: number;
  observing: number;
  fieldsExtracted: number;
  fieldsCorrected: number;
  orderDrafts: number;
  monthsWithOrderImports: number;
  contractFieldsProposed: number;
  contractFieldsCorrected: number;
  contractsMeasured: number;
  hasCredit: boolean;
  hasChurn: boolean;
  hasTriage: boolean;
};

/** Sums the blocks the server measured; a null block adds nothing. */
export function totalsOf(months: MonitoringMonth[]): PeriodTotals {
  const totals: PeriodTotals = {
    portalOrders: 0,
    monthsWithPortal: 0,
    blockedOrders: 0,
    decidedOrders: 0,
    approved: 0,
    rejected: 0,
    approvedByFinance: 0,
    rejectedByFinance: 0,
    approvedByManager: 0,
    rejectedByManager: 0,
    contacted: 0,
    returned: 0,
    observing: 0,
    fieldsExtracted: 0,
    fieldsCorrected: 0,
    orderDrafts: 0,
    monthsWithOrderImports: 0,
    contractFieldsProposed: 0,
    contractFieldsCorrected: 0,
    contractsMeasured: 0,
    hasCredit: false,
    hasChurn: false,
    hasTriage: false,
  };
  for (const entry of months) {
    if (entry.portalShare) {
      totals.portalOrders += entry.portalShare.portalOrders;
      totals.monthsWithPortal += 1;
    }
    if (entry.credit) {
      const { decisions } = entry.credit;
      totals.hasCredit = true;
      totals.blockedOrders += entry.credit.blockedOrders;
      totals.decidedOrders += entry.credit.decidedOrders;
      totals.approvedByFinance += decisions.approvedByFinance;
      totals.rejectedByFinance += decisions.rejectedByFinance;
      totals.approvedByManager += decisions.approvedByManager;
      totals.rejectedByManager += decisions.rejectedByManager;
    }
    if (entry.churnContacts) {
      totals.hasChurn = true;
      totals.contacted += entry.churnContacts.contactedCustomers;
      totals.returned += entry.churnContacts.returnedCustomers;
      totals.observing += entry.churnContacts.stillObserving;
    }
    if (entry.triageCorrections) {
      const triage = entry.triageCorrections;
      totals.hasTriage = true;
      totals.contractsMeasured += triage.contractsMeasured;
      totals.contractFieldsProposed += triage.contractFieldsProposed;
      totals.contractFieldsCorrected += triage.contractFieldsCorrected;
      if (triage.orderDrafts !== null) {
        totals.monthsWithOrderImports += 1;
        totals.orderDrafts += triage.orderDrafts;
        totals.fieldsExtracted += triage.orderFieldsExtracted ?? 0;
        totals.fieldsCorrected += triage.orderFieldsCorrected ?? 0;
      }
    }
  }
  totals.approved = totals.approvedByFinance + totals.approvedByManager;
  totals.rejected = totals.rejectedByFinance + totals.rejectedByManager;
  return totals;
}

function plural(count: number, one: string, many: string) {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

/**
 * One plain sentence read from the figures the server sent, or null when the
 * period has nothing to say. Nothing here is invented.
 */
export function buildInsight(metrics: MonitoringMetrics): string | null {
  const totals = totalsOf(metrics.months);
  const shares = monthsWithShare(metrics.months);
  const latest = shares.at(-1);
  const before = shares.at(-2);
  if (latest) {
    const base = `O portal respondeu por ${formatShare(latest.basisPoints)} dos pedidos do ERP em ${monthLabel(latest.month)}`;
    return before
      ? `${base}, ${formatPointsDelta(latest.basisPoints, before.basisPoints)} em relação a ${monthLabel(before.month)}.`
      : `${base}.`;
  }
  if (totals.monthsWithPortal > 0) {
    return `O portal recebeu ${plural(totals.portalOrders, "pedido", "pedidos")} no período; a participação sobre o ERP ainda não pode ser calculada.`;
  }
  return null;
}
