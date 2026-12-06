import { useId } from "react";

import { Button } from "@/shared/ui/button";

import { formatCount, formatLines } from "../lib/format-count";
import { actionLabel, reasonLabel } from "../lib/history-load-labels";
import type {
  HistoryLoadIssueFilters,
  HistoryLoadIssues,
  HistoryLoadReport,
} from "../types/history-load";

const ALL = "";

const selectClass =
  "bg-surface text-ink border-line-forte w-full min-w-0 rounded-md border px-3 py-2";
const labelClass = "font-display text-ink-muted text-sm font-semibold";

/** File and problem-type filters built from the summary; "" means all. */
export function HistoryLoadFilters({
  report,
  filters,
  onChange,
}: {
  report: HistoryLoadReport;
  filters: HistoryLoadIssueFilters;
  onChange: (filters: HistoryLoadIssueFilters) => void;
}) {
  const files = report.files.map((file) => file.sourceFile);
  const types = [
    ...new Set(
      report.files.flatMap((file) =>
        file.problems.map((problem) => problem.reason),
      ),
    ),
  ].sort((a, b) => reasonLabel(a).localeCompare(reasonLabel(b), "pt-BR"));
  const fileId = useId();
  const typeId = useId();
  // A change of either filter starts again from the first page.
  const choose = (change: Partial<HistoryLoadIssueFilters>) =>
    onChange({ ...filters, ...change, page: 1 });

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="flex min-w-0 flex-col gap-1 sm:max-w-xs">
        <label htmlFor={fileId} className={labelClass}>
          Arquivo
        </label>
        <select
          id={fileId}
          value={filters.file ?? ALL}
          onChange={(event) =>
            choose({ file: event.target.value || undefined })
          }
          className={selectClass}
        >
          <option value={ALL}>Todos os arquivos</option>
          {files.map((file) => (
            <option key={file} value={file}>
              {file}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-0 flex-col gap-1 sm:max-w-xs">
        <label htmlFor={typeId} className={labelClass}>
          Tipo de problema
        </label>
        <select
          id={typeId}
          value={filters.type ?? ALL}
          onChange={(event) =>
            choose({ type: event.target.value || undefined })
          }
          className={selectClass}
        >
          <option value={ALL}>Todos os tipos</option>
          {types.map((type) => (
            <option key={type} value={type}>
              {reasonLabel(type)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/** A later page without lines, as when the total shrank while browsing. */
function PageBeyondEnd({ onFirstPage }: { onFirstPage: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p>Esta página não tem mais linhas.</p>
      <Button variant="secondary" size="sm" onClick={onFirstPage}>
        Voltar à primeira página
      </Button>
    </div>
  );
}

/** One page of lines, in the order the API returns, with its pagination. */
export function HistoryLoadIssueTable({
  issues,
  onPage,
}: {
  issues: HistoryLoadIssues;
  onPage: (page: number) => void;
}) {
  if (issues.items.length === 0) {
    if (issues.page > 1) {
      return <PageBeyondEnd onFirstPage={() => onPage(1)} />;
    }
    return <p>Nenhuma linha com esses filtros.</p>;
  }
  const pages = Math.max(1, Math.ceil(issues.total / issues.pageSize));
  return (
    <div className="flex flex-col gap-4">
      <table
        aria-label="Linhas da carga"
        className="w-full border-collapse text-left text-sm"
      >
        <thead>
          <tr className="border-line border-b">
            <th scope="col" className="py-2 pr-2 font-semibold">
              Arquivo
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-semibold">
              Linha
            </th>
            <th scope="col" className="py-2 pr-2 font-semibold">
              Situação
            </th>
            <th scope="col" className="py-2 font-semibold">
              Tipo de problema
            </th>
          </tr>
        </thead>
        <tbody>
          {issues.items.map((line, index) => (
            <tr
              // The API gives no identifier and two entries may be identical.
              key={`${line.sourceFile}:${String(line.sourceLine)}:${line.action}:${line.reason}:${String(index)}`}
              className="border-line border-b align-top"
            >
              <td className="py-2 pr-2 break-words">{line.sourceFile}</td>
              <td className="py-2 pr-4 text-right tabular-nums">
                {formatCount(line.sourceLine)}
              </td>
              <td className="py-2 pr-2">{actionLabel(line.action)}</td>
              <td className="py-2">{reasonLabel(line.reason)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <nav
        aria-label="Paginação das linhas"
        className="flex flex-wrap items-center gap-3"
      >
        <Button
          variant="secondary"
          size="sm"
          disabled={issues.page <= 1}
          onClick={() => onPage(issues.page - 1)}
        >
          Anterior
        </Button>
        <span className="tabular-nums">
          Página {formatCount(issues.page)} de {formatCount(pages)}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={issues.page >= pages}
          onClick={() => onPage(issues.page + 1)}
        >
          Próxima
        </Button>
        <span className="text-ink-muted text-sm tabular-nums">
          {formatLines(issues.total)}
        </span>
      </nav>
    </div>
  );
}
