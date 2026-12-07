import { queryOptions, skipToken } from "@tanstack/react-query";

import type { CivilDate } from "@/shared/lib/civil-date";

import type {
  OverduePortfolio,
  SalesDashboardSource,
} from "../api/sales-dashboard-source";
import { isNotCovered, isWeekNotCovered } from "../lib/week-coverage";

/** A week without data is a fixed answer: asking again cannot change it. */
function retryWeeklyRevenue(failureCount: number, error: Error) {
  return failureCount < 1 && !isWeekNotCovered(error);
}

/**
 * Each week has its own key, so a late answer for an abandoned week never
 * lands on the week on screen. The source kind keeps sample and real figures
 * apart.
 */
export function weeklyRevenueQueryOptions(
  source: SalesDashboardSource,
  weekStart?: CivilDate,
) {
  return queryOptions({
    queryKey: [
      "sales-dashboard",
      source.kind,
      "weekly-revenue",
      weekStart ?? "latest",
    ],
    queryFn: () => source.getWeeklyRevenue(weekStart),
    retry: retryWeeklyRevenue,
  });
}

export function overdueCustomersQueryOptions(
  source: SalesDashboardSource,
  portfolio: OverduePortfolio,
) {
  return queryOptions({
    queryKey: ["sales-dashboard", source.kind, "overdue-customers", portfolio],
    queryFn: () => source.getOverdueCustomers(portfolio),
  });
}

export function monthlyRevenueQueryOptions(source: SalesDashboardSource) {
  return queryOptions({
    queryKey: ["sales-dashboard", source.kind, "monthly-revenue"],
    queryFn: () => source.getMonthlyRevenue(),
  });
}

export function monthDetailQueryOptions(
  source: SalesDashboardSource,
  month: string | undefined,
) {
  return queryOptions({
    queryKey: ["sales-dashboard", source.kind, "month-detail", month],
    queryFn:
      month === undefined ? skipToken : () => source.getMonthDetail(month),
    retry: (failureCount, error) => failureCount < 1 && !isNotCovered(error),
  });
}
