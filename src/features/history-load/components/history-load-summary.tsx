import { Card } from "@/shared/ui/card";

import { formatCount, formatLines } from "../lib/format-count";
import { actionLabel, reasonLabel } from "../lib/history-load-labels";
import type { HistoryLoadReport } from "../types/history-load";

type LoadedReport = HistoryLoadReport & {
  run: NonNullable<HistoryLoadReport["run"]>;
};

const COUNTS = [
  ["Lidas", "read"],
  ["Corrigidas", "corrected"],
  ["Descartadas", "discarded"],
  ["Pendentes", "pending"],
] as const;

/** One card per source file, in the order the API sends. */
export function HistoryLoadSummary({ report }: { report: LoadedReport }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {report.files.map((file) => (
        <Card key={file.sourceFile} title={file.sourceFile}>
          <dl className="grid gap-2">
            {COUNTS.map(([term, key]) => (
              <div
                key={key}
                className="flex items-baseline justify-between gap-4"
              >
                <dt className="text-ink-muted">{term}</dt>
                <dd className="text-ink font-semibold tabular-nums">
                  {formatCount(file[key])}
                </dd>
              </div>
            ))}
          </dl>
          {file.problems.length === 0 ? (
            <p className="text-ink-muted mt-4 text-sm">
              Nenhum problema neste arquivo.
            </p>
          ) : (
            <ul
              aria-label="Tipos de problema"
              className="border-line text-ink-muted mt-4 flex flex-col gap-1 border-t pt-3 text-sm"
            >
              {file.problems.map((problem) => (
                <li key={`${problem.action}:${problem.reason}`}>
                  {reasonLabel(problem.reason)} · {actionLabel(problem.action)}{" "}
                  · {formatLines(problem.count)}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>
  );
}
