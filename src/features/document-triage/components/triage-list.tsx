import { useId, useState } from "react";
import { Link } from "react-router-dom";

import { formatRecifeDateTime } from "@/shared/lib/datetime";
import { Button } from "@/shared/ui/button";
import { DataTable } from "@/shared/ui/data-table";
import type { DataTableColumn } from "@/shared/ui/data-table";
import { StatusChip } from "@/shared/ui/status-chip";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { customerLabel, documentTypeLabel } from "../lib/triage-labels";
import { triagePath } from "../lib/triage-path";
import { useTriageList } from "../queries/use-triage-list";
import type { DocumentTriageSummary } from "../types/document-triage";
import { DownloadPdfButton } from "./download-pdf-button";
import {
  TriageEmptyState,
  TriageErrorState,
  TriageLoadingState,
} from "./triage-states";

const typeIcons = {
  order: "cart",
  contract: "contract",
  other: "dot",
} as const;

/** The type, or the status in words: never color alone. */
function Outcome({ triage }: { triage: DocumentTriageSummary }) {
  if (triage.status === "unreadable") {
    return <StatusChip tone="warn" label="Não lido" />;
  }
  if (triage.status === "failed") {
    return <StatusChip tone="bad" label="Falhou" />;
  }
  return (
    <StatusChip
      tone="neutral"
      icon={triage.documentType ? typeIcons[triage.documentType] : undefined}
      label={documentTypeLabel(triage.documentType)}
    />
  );
}

function Actions({
  source,
  triage,
}: {
  source: DocumentTriageSource;
  triage: DocumentTriageSummary;
}) {
  return (
    <div className="flex flex-wrap items-start gap-x-3 @3xl:justify-center">
      <Link
        to={triagePath(triage.id)}
        aria-label={`Ver resultado: ${triage.fileName}`}
        className="text-azul hover:text-azul-hover inline-flex min-h-9 items-center text-sm font-semibold underline underline-offset-4"
      >
        Ver resultado
      </Link>
      <DownloadPdfButton
        variant="link"
        source={source}
        id={triage.id}
        fileName={triage.fileName}
      />
    </div>
  );
}

function triageColumns(
  source: DocumentTriageSource,
): DataTableColumn<DocumentTriageSummary>[] {
  return [
    {
      header: "Arquivo",
      cell: (triage) => (
        <span className="font-sans text-sm">{triage.fileName}</span>
      ),
    },
    {
      header: "Data",
      cell: (triage) => formatRecifeDateTime(triage.createdAt),
    },
    { header: "Tipo", cell: (triage) => <Outcome triage={triage} /> },
    {
      header: "Cliente",
      wide: true,
      cell: (triage) => customerLabel(triage.customer),
    },
    {
      header: "Ações",
      wide: true,
      labelled: false,
      cell: (triage) => <Actions source={source} triage={triage} />,
    },
  ];
}

export function TriageList({ source }: { source: DocumentTriageSource }) {
  const titleId = useId();
  const [page, setPage] = useState(1);
  const query = useTriageList(source, page);
  // Error before data: losing access hides what was already listed.
  const list = query.isError ? undefined : query.data;
  // Remembered so the page controls, and keyboard focus on them, stay while
  // another page loads. Its items never show under the previous number.
  const [knownTotal, setKnownTotal] = useState(0);
  if (list && list.totalPages !== knownTotal) setKnownTotal(list.totalPages);
  const totalPages = list?.totalPages ?? knownTotal;

  return (
    <section aria-labelledby={titleId} className="grid min-w-0 gap-4">
      <h2
        id={titleId}
        className="font-display text-ink text-lg leading-7 font-bold"
      >
        Triagens anteriores
      </h2>
      {query.isError ? (
        <TriageErrorState onRetry={() => void query.refetch()} />
      ) : !list ? (
        <TriageLoadingState />
      ) : list.items.length === 0 ? (
        <TriageEmptyState>Nenhuma triagem ainda.</TriageEmptyState>
      ) : (
        <DataTable
          label="Triagens anteriores"
          columns={triageColumns(source)}
          rows={list.items}
          rowKey={(triage) => triage.id}
        />
      )}
      {!query.isError && (totalPages > 1 || page > 1) ? (
        <nav
          aria-label="Páginas das triagens"
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={!list || page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Anterior
          </Button>
          {page <= totalPages ? (
            <span className="text-ink-muted text-sm tabular-nums">
              Página {page} de {totalPages}
            </span>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            disabled={!list || page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Próxima
          </Button>
        </nav>
      ) : null}
    </section>
  );
}
