import { queryOptions } from "@tanstack/react-query";

import type { HistoryLoadSource } from "../api/history-load-source";
import type { HistoryLoadIssueFilters } from "../types/history-load";

/** The source kind keeps sample and real figures apart in the cache. */
export function historyLoadReportQueryOptions(source: HistoryLoadSource) {
  return queryOptions({
    queryKey: ["history-load", source.kind, "report"],
    queryFn: () => source.getReport(),
  });
}

/**
 * Every filter and the page are in the key, so a late answer for an abandoned
 * filter never lands on the one on screen; no placeholder keeps old lines.
 */
export function historyLoadIssuesQueryOptions(
  source: HistoryLoadSource,
  filters: HistoryLoadIssueFilters,
) {
  return queryOptions({
    queryKey: [
      "history-load",
      source.kind,
      "issues",
      filters.file ?? "",
      filters.type ?? "",
      filters.page,
    ],
    queryFn: () => source.getIssues(filters),
  });
}
