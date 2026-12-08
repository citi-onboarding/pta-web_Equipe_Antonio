import { useQueries, useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";

import type { CivilDate } from "@/shared/lib/civil-date";

import type { SalesDashboardSource } from "../api/sales-dashboard-source";
import { normalBand } from "../lib/normal-band";
import type { NormalBand } from "../lib/normal-band";
import { isWeekNotCovered } from "../lib/week-coverage";
import {
  canGoToOlderWeeks,
  weekSlots,
  windowNewestWeek,
  windowRequestStarts,
} from "../lib/week-series";
import type { WeekAnswer, WeekSlot } from "../lib/week-series";
import type { WeeklyRevenue } from "../types/sales-dashboard";
import { weeklyRevenueQueryOptions } from "./sales-dashboard-queries";

export type WeeklyChart =
  | { status: "loading"; newestWeek?: CivilDate; latestWeek?: CivilDate }
  | {
      status: "failed" | "no-data";
      newestWeek?: CivilDate;
      latestWeek?: CivilDate;
      retry: () => void;
    }
  | {
      status: "ready";
      newestWeek: CivilDate;
      latestWeek: CivilDate;
      slots: WeekSlot[];
      band?: NormalBand;
      someFailed: boolean;
      canGoOlder: boolean;
      retry: () => void;
    };

function toAnswer(query: UseQueryResult<WeeklyRevenue>): WeekAnswer {
  // An error first: a refetch that failed hides figures loaded before.
  if (query.isError)
    return isWeekNotCovered(query.error)
      ? { status: "not-covered" }
      : { status: "failed" };
  if (query.data) return { status: "covered", revenue: query.data };
  return { status: "pending" };
}

/**
 * The week a weekly request is for: the newest window asks for its newest
 * week without `weekStart`, so that it shares the cache with the request
 * that tells which week closed last.
 */
export function weekRequestStart(
  weekStart: CivilDate,
  latestWeek: CivilDate | undefined,
): CivilDate | undefined {
  return weekStart === latestWeek ? undefined : weekStart;
}

/**
 * The thirteen weeks of the window `offset` windows before the latest closed
 * week, from seven weekly requests (see `weekSlots`).
 */
export function useWeeklyChart(
  source: SalesDashboardSource,
  offset: number,
): WeeklyChart {
  const latest = useQuery(weeklyRevenueQueryOptions(source));
  const latestWeek = latest.isError ? undefined : latest.data?.week.start;
  const newestWeek =
    latestWeek === undefined ? undefined : windowNewestWeek(latestWeek, offset);
  const starts = newestWeek ? windowRequestStarts(newestWeek) : [];
  // The latest week is already observed above: a second observer of the
  // same request would refetch it as soon as it mounts.
  const others = useQueries({
    queries: starts
      .filter((start) => start !== latestWeek)
      .map((start) => weeklyRevenueQueryOptions(source, start)),
  });
  let next = 0;
  const queries = starts.map((start) =>
    start === latestWeek ? latest : others[next++],
  );

  if (latest.isError) {
    const retry = () => void latest.refetch();
    return isWeekNotCovered(latest.error)
      ? { status: "no-data", retry }
      : { status: "failed", retry };
  }
  if (!latestWeek || !newestWeek) return { status: "loading" };

  const answers = queries.map(toAnswer);
  const retry = () =>
    queries.forEach((query, index) => {
      if (answers[index].status === "failed") void query.refetch();
    });
  const newest = answers[0];
  if (newest?.status === "failed")
    return { status: "failed", newestWeek, latestWeek, retry };
  if (newest?.status === "not-covered")
    return { status: "no-data", newestWeek, latestWeek, retry };
  if (answers.some((answer) => answer.status === "pending"))
    return { status: "loading", newestWeek, latestWeek };

  const slots = weekSlots(newestWeek, answers);
  return {
    status: "ready",
    newestWeek,
    latestWeek,
    slots,
    band: normalBand(slots),
    someFailed: answers.some((answer) => answer.status === "failed"),
    canGoOlder: canGoToOlderWeeks(answers),
    retry,
  };
}
