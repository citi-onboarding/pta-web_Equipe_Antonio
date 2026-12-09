import { Button } from "@/shared/ui/button";
import { DataTable, type DataTableColumn } from "@/shared/ui/data-table";
import {
  FilterField,
  FilterPanel,
  filterControl,
} from "@/shared/ui/filter-panel";

import { formatCount, formatLines } from "../lib/format-count";
import { actionLabel, reasonLabel } from "../lib/history-load-labels";
import type {
  HistoryLoadIssueFilters,
  HistoryLoadIssues,
  HistoryLoadReport,
} from "../types/history-load";

const ALL = "";

type Line = { line: HistoryLoadIssues["items"][number]; index: number };

const columns: readonly DataTableColumn<Line>[] = [
  { header: "Arquivo", cell: ({ line }) => line.sourceFile },
  { header: "Linha", cell: ({ line }) => formatCount(line.sourceLine) },
  { header: "Ação", cell: ({ line }) => actionLabel(line.action) },
  { header: "Tipo de problema", cell: ({ line }) => reasonLabel(line.reason) },
];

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
  // A change of either filter starts again from the first page.
  const choose = (change: Partial<HistoryLoadIssueFilters>) =>
    onChange({ ...filters, ...change, page: 1 });

  return (
    <FilterPanel label="Filtros das linhas">
      <div className="grid gap-4 sm:grid-cols-2">
        <FilterField label="Arquivo">
          <select
            value={filters.file ?? ALL}
            onChange={(event) =>
              choose({ file: event.target.value || undefined })
            }
            className={filterControl}
          >
            <option value={ALL}>Todos os arquivos</option>
            {files.map((file) => (
              <option key={file} value={file}>
                {file}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Tipo de problema">
          <select
            value={filters.type ?? ALL}
            onChange={(event) =>
              choose({ type: event.target.value || undefined })
            }
            className={filterControl}
          >
            <option value={ALL}>Todos os tipos</option>
            {types.map((type) => (
              <option key={type} value={type}>
                {reasonLabel(type)}
              </option>
            ))}
          </select>
        </FilterField>
      </div>
    </FilterPanel>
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
      <DataTable
        label="Linhas da carga"
        columns={columns}
        rows={issues.items.map((line, index) => ({ line, index }))}
        // The API gives no identifier and two entries may be identical.
        rowKey={({ line, index }) =>
          `${line.sourceFile}:${String(line.sourceLine)}:${line.action}:${line.reason}:${String(index)}`
        }
      />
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
