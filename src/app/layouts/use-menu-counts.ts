import { useContext } from "react";
import { useQueries } from "@tanstack/react-query";

import {
  createApiNoticesSource,
  createExampleNoticesSource,
} from "@/features/contracts/api/notices-source";
import { noticesQueryOptions } from "@/features/contracts/queries/contracts-queries";
import { financeQueueQueryOptions } from "@/features/orders/queries/finance-queries";
import { overdueCustomersQueryOptions } from "@/features/sales-dashboard/queries/sales-dashboard-queries";
import { env } from "@/shared/lib/env/env";

import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";
import { useSalesDashboardSource } from "../sales-dashboard-source";
import { PortalClientsContext } from "../session/portal-clients";

export type MenuCount = { value: number; words: string };
export type MenuCounts = Partial<Record<string, MenuCount>>;

/** A count worth showing: answered and above zero. */
function shown(value: number | undefined, words: (value: number) => string) {
  return value !== undefined && value > 0
    ? { value, words: words(value) }
    : undefined;
}

/**
 * The counts beside menu entries, from the same queries as their pages. Each
 * role requests only the counts it can read. Contract sample notices are
 * counted only alongside the sample contracts page.
 */
export function useMenuCounts(role: PortalRole): MenuCounts {
  const salesSource = useSalesDashboardSource();
  const ordersSource = useOrdersSource(role);
  const clients = useContext(PortalClientsContext);

  const countsOverdue = role === "SELLER" && salesSource.kind === "api";
  const countsQueue =
    (role === "FINANCE" || role === "MANAGER") && ordersSource.kind === "api";
  const countsNotices =
    role === "MANAGER" &&
    env.VITE_NOTICES_SOURCE === env.VITE_CONTRACTS_SOURCE &&
    (env.VITE_NOTICES_SOURCE === "example" || clients !== null);

  const overdueQueries: ReturnType<typeof overdueCustomersQueryOptions>[] =
    countsOverdue ? [overdueCustomersQueryOptions(salesSource, "own")] : [];
  const queueQueries: ReturnType<typeof financeQueueQueryOptions>[] =
    countsQueue
      ? [
          {
            ...financeQueueQueryOptions(ordersSource),
            // The menu stays mounted on every page: a count half a minute old
            // is fine, and the queue page still reads it fresh.
            staleTime: 30_000,
          },
        ]
      : [];
  const noticeQueries: ReturnType<typeof noticesQueryOptions>[] = countsNotices
    ? env.VITE_NOTICES_SOURCE === "example"
      ? [noticesQueryOptions(createExampleNoticesSource("MANAGER"))]
      : clients
        ? [noticesQueryOptions(createApiNoticesSource(clients.protectedClient))]
        : []
    : [];

  const overdue = useQueries({ queries: overdueQueries }).at(0);
  const queue = useQueries({ queries: queueQueries }).at(0);
  const notices = useQueries({ queries: noticeQueries }).at(0);
  const overdueCount =
    overdue && !overdue.isError ? overdue.data?.customers.length : undefined;
  const queueCount =
    queue && !queue.isError ? queue.data?.orders.length : undefined;
  const noticeCount =
    notices && !notices.isError ? notices.data?.notices.length : undefined;

  return {
    [navigation.overdueCustomers.path]: shown(overdueCount, (value) =>
      value === 1 ? "1 cliente" : `${value} clientes`,
    ),
    [navigation.financeQueue.path]: shown(queueCount, (value) =>
      value === 1 ? "1 pedido aguardando" : `${value} pedidos aguardando`,
    ),
    [navigation.contracts.path]: shown(noticeCount, (value) =>
      value === 1 ? "1 contrato pede aviso" : `${value} contratos pedem aviso`,
    ),
  };
}
