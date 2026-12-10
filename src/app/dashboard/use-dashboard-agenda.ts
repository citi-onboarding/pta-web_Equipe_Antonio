import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { contractsQueryOptions } from "@/features/contracts/queries/contracts-queries";
import { financeQueueQueryOptions } from "@/features/orders/queries/finance-queries";
import type { SalesDashboardSource } from "@/features/sales-dashboard/api/sales-dashboard-source";
import type { OverdueCustomers } from "@/features/sales-dashboard/types/sales-dashboard";

import { useContractsSource } from "../contracts-source";
import type { PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";
import { AGENDA_LIMIT, rankAgenda } from "./agenda";
import type { AgendaMatter } from "./agenda";

export type DashboardAgenda =
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | {
      status: "ready";
      /** The most urgent matters, the ones shown. */
      matters: AgendaMatter[];
      /** Every matter, shown or not. */
      total: number;
      handled: ReadonlySet<string>;
      toggleHandled: (customerCode: string) => void;
    };

/**
 * The weekly matters of the role. Contracts are read only by a manager and
 * the finance queue only by finance, so no role asks for a route that would
 * answer it 403. A source joins only when it is of the dashboard's kind, so
 * sample and real records never mix. `Já tratei` lives in this state only.
 */
export function useDashboardAgenda(
  role: PortalRole,
  source: SalesDashboardSource,
  overdue: UseQueryResult<OverdueCustomers>,
): DashboardAgenda {
  const contractsSource = useContractsSource();
  const ordersSource = useOrdersSource(role);
  const readsContracts =
    role === "MANAGER" && contractsSource.kind === source.kind;
  const readsQueue = role === "FINANCE" && ordersSource.kind === source.kind;
  const contracts = useQuery({
    ...contractsQueryOptions(contractsSource),
    enabled: readsContracts,
  });
  const queue = useQuery({
    ...financeQueueQueryOptions(ordersSource),
    enabled: readsQueue,
  });
  const [handled, setHandled] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );

  const parts: UseQueryResult[] = [
    overdue,
    ...(readsContracts ? [contracts] : []),
    ...(readsQueue ? [queue] : []),
  ];
  if (parts.some((query) => query.isError)) {
    return {
      status: "failed",
      retry: () => {
        for (const query of parts) if (query.isError) void query.refetch();
      },
    };
  }
  if (
    overdue.data === undefined ||
    (readsContracts && contracts.data === undefined) ||
    (readsQueue && queue.data === undefined)
  ) {
    return { status: "loading" };
  }

  const ranked = rankAgenda({
    overdue: overdue.data.customers,
    contracts: readsContracts ? contracts.data?.contracts : undefined,
    queue: readsQueue ? queue.data?.orders : undefined,
  });
  return {
    status: "ready",
    matters: ranked.slice(0, AGENDA_LIMIT),
    total: ranked.length,
    handled,
    toggleHandled: (code) =>
      setHandled((current) => {
        const next = new Set(current);
        if (!next.delete(code)) next.add(code);
        return next;
      }),
  };
}
