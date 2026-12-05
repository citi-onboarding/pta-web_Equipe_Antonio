import type { ApiClient } from "@/shared/lib/api/create-client";

import {
  exampleHistoryLoadReport,
  getExampleHistoryLoadIssues,
} from "../lib/example-history-load";
import type {
  HistoryLoadIssueFilters,
  HistoryLoadIssues,
  HistoryLoadReport,
} from "../types/history-load";
import { getHistoryLoadIssues } from "./get-history-load-issues";
import { getHistoryLoadReport } from "./get-history-load-report";

/** Where the report comes from (VITE_HISTORY_LOAD_SOURCE). */
export type HistoryLoadSourceKind = "example" | "api";

export type HistoryLoadSource = {
  kind: HistoryLoadSourceKind;
  getReport(): Promise<HistoryLoadReport>;
  getIssues(filters: HistoryLoadIssueFilters): Promise<HistoryLoadIssues>;
};

/** Real figures from the portal API, sent with the client's session token. */
export function createApiHistoryLoadSource(
  client: ApiClient,
): HistoryLoadSource {
  return {
    kind: "api",
    getReport: () => getHistoryLoadReport(client),
    getIssues: (filters) => getHistoryLoadIssues(client, filters),
  };
}

/** Invented figures, shown with the sample-data notice. */
export function createExampleHistoryLoadSource(): HistoryLoadSource {
  return {
    kind: "example",
    getReport: () => Promise.resolve(exampleHistoryLoadReport()),
    getIssues: (filters) =>
      Promise.resolve(getExampleHistoryLoadIssues(filters)),
  };
}
