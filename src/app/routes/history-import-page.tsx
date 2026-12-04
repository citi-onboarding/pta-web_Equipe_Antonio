import { useId, useRef, useState } from "react";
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
  const hasRun = Boolean(report.data?.run);
  const issues = useQuery({
    ...historyLoadIssuesQueryOptions(source, filters),
    enabled: hasRun,
  });
  // The pagination leaves the screen while the new page loads, so focus moves
  // to the heading that stays.
  const goToPage = (page: number) => {
    linesTitleRef.current?.focus();
    setFilters({ ...filters, page });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={navigation.historyImport.label} />
      {source.kind === "example" ? <SampleDataNotice /> : null}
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
                  className="font-display text-ink text-2xl font-bold"
                >
                  Linhas corrigidas, descartadas e pendentes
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
