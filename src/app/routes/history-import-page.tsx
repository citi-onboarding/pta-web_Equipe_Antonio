import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  HistoryLoadFilters,
  HistoryLoadIssueTable,
} from "@/features/history-load/components/history-load-issues";
import {
  QueryResult,
  SampleDataNotice,
} from "@/features/history-load/components/history-load-states";
import { HistoryLoadSummary } from "@/features/history-load/components/history-load-summary";
import { historyLoadEyebrow } from "@/features/history-load/lib/history-load-eyebrow";
import {
  historyLoadIssuesQueryOptions,
  historyLoadReportQueryOptions,
} from "@/features/history-load/queries/history-load-queries";
import type { HistoryLoadIssueFilters } from "@/features/history-load/types/history-load";
import { PageHeading } from "@/shared/ui/page-heading";

import { useHistoryLoadSource } from "../history-load-source";
import { navigation } from "../navigation";

/** The administrator's report of the latest completed history load (RN-16). */
export function HistoryImportPage() {
  const source = useHistoryLoadSource();
  const report = useQuery(historyLoadReportQueryOptions(source));
  const [filters, setFilters] = useState<HistoryLoadIssueFilters>({ page: 1 });
  const linesTitleId = useId();
  const linesTitleRef = useRef<HTMLHeadingElement>(null);
  const reportRun = report.data?.run?.id ?? null;
  const issues = useQuery({
    ...historyLoadIssuesQueryOptions(source, filters, reportRun),
    enabled: reportRun !== null,
  });
  // A load can finish between the two reads, so the list may belong to
  // another load than the summary. Read the summary again once per pair of
  // loads; a server that keeps disagreeing never causes a loop.
  const issuesRun = issues.data ? (issues.data.run?.id ?? null) : undefined;
  const settled =
    report.isSuccess &&
    issues.isSuccess &&
    !report.isFetching &&
    !issues.isFetching;
  const mismatch =
    reportRun !== null && issuesRun !== undefined && issuesRun !== reportRun;
  const refreshedPair = useRef<string | null>(null);
  const refetchReport = report.refetch;
  useEffect(() => {
    if (!settled || !mismatch) return;
    const pair = `${reportRun}:${issuesRun}`;
    if (refreshedPair.current === pair) return;
    refreshedPair.current = pair;
    void refetchReport();
  }, [settled, mismatch, reportRun, issuesRun, refetchReport]);
  // The pagination leaves the screen while the new page loads, so focus moves
  // to the heading that stays.
  const goToPage = (page: number) => {
    linesTitleRef.current?.focus();
    setFilters({ ...filters, page });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        eyebrow={historyLoadEyebrow(report.isError ? undefined : report.data)}
        title={navigation.historyImport.label}
        subtitle="O que a última carga leu, corrigiu, descartou e deixou pendente em cada arquivo."
      />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      {mismatch && report.isFetching ? (
        <p role="status">Uma carga nova terminou. Atualizando…</p>
      ) : null}
      <QueryResult query={report}>
        {(data) =>
          data.run ? (
            <>
              <HistoryLoadSummary report={{ ...data, run: data.run }} />
              <section
                aria-labelledby={linesTitleId}
                className="flex flex-col gap-4"
              >
                <h2
                  id={linesTitleId}
                  ref={linesTitleRef}
                  tabIndex={-1}
                  className="font-display text-ink text-xl font-bold"
                >
                  Linhas afetadas
                </h2>
                <HistoryLoadFilters
                  report={data}
                  filters={filters}
                  onChange={setFilters}
                />
                <QueryResult query={issues}>
                  {(page) => (
                    <HistoryLoadIssueTable issues={page} onPage={goToPage} />
                  )}
                </QueryResult>
              </section>
            </>
          ) : (
            <p>A carga ainda não rodou.</p>
          )
        }
      </QueryResult>
    </div>
  );
}
