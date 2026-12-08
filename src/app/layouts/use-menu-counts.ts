import { useQueries } from "@tanstack/react-query";

import { financeQueueQueryOptions } from "@/features/orders/queries/finance-queries";
import { overdueCustomersQueryOptions } from "@/features/sales-dashboard/queries/sales-dashboard-queries";

import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";
import { useSalesDashboardSource } from "../sales-dashboard-source";

export type MenuCount = { value: number; words: string };

/** A count worth showing: answered and above zero. */
function shown(value: number | undefined, words: (value: number) => string) {
  return value !== undefined && value > 0
    ? { value, words: words(value) }
    : undefined;
}

/**
 * The counts beside menu entries, from the same queries as their pages: a
 * seller's own overdue customers, and the orders waiting for finance for
 * finance and the manager. No other role asks for them. Loading, a failure
 * or zero give no count, never a 0.
 */
export function useMenuCounts(
  role: PortalRole,
): Partial<Record<string, MenuCount>> {
  const salesSource = useSalesDashboardSource();
  const ordersSource = useOrdersSource(role);
  const countsOverdue = role === "SELLER";
  const countsQueue = role === "FINANCE" || role === "MANAGER";
  // Only the query of the role exists, so no other role leaves even an idle
  // entry in the cache.
  const overdueQueries: ReturnType<typeof overdueCustomersQueryOptions>[] =
    countsOverdue ? [overdueCustomersQueryOptions(salesSource, "own")] : [];
  const queueQueries: ReturnType<typeof financeQueueQueryOptions>[] =
    countsQueue ? [financeQueueQueryOptions(ordersSource)] : [];
  const overdue = useQueries({ queries: overdueQueries }).at(0);
  const queue = useQueries({ queries: queueQueries }).at(0);
  const overdueCount =
    overdue && !overdue.isError ? overdue.data?.customers.length : undefined;
  const queueCount =
    queue && !queue.isError ? queue.data?.orders.length : undefined;

  return {
    [navigation.overdueCustomers.path]: shown(overdueCount, (value) =>
      value === 1 ? "1 cliente" : `${value} clientes`,
    ),
    [navigation.financeQueue.path]: shown(queueCount, (value) =>
      value === 1 ? "1 pedido aguardando" : `${value} pedidos aguardando`,
    ),
  };
}
