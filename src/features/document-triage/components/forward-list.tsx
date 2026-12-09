import { useId, useState } from "react";

import { formatRecifeFullDateTime } from "@/shared/lib/datetime";
import { Button } from "@/shared/ui/button";
import { DataTable } from "@/shared/ui/data-table";
import type { DataTableColumn } from "@/shared/ui/data-table";
import { StatusChip } from "@/shared/ui/status-chip";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { forwardDownloadMessage } from "../lib/forward-problems";
import { summaryLines } from "../lib/summary-lines";
import { useDownloadForwarded } from "../queries/use-download-forwarded";
import { useForwardList } from "../queries/use-forward-list";
import {
  forwardDestinationLabels,
  forwarderRoleLabels,
} from "../types/document-forward";
import type {
  ForwardBox,
  ForwardListItem,
  ForwardReaderRole,
} from "../types/document-forward";
import {
  TriageEmptyState,
  TriageErrorState,
  TriageLoadingState,
} from "./triage-states";

const expiredNotice = "PDF indisponível: apagado depois de 90 dias.";

/** The PDF only while it exists; a forward that outlived it says so. */
function ForwardFile({
  source,
  forward,
}: {
  source: DocumentTriageSource;
  forward: ForwardListItem;
}) {
  const file = useDownloadForwarded({
    source,
    id: forward.documentId,
    fileName: forward.fileName,
  });

  if (!forward.fileAvailable)
    return <p className="text-ink-muted text-sm">{expiredNotice}</p>;
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="link"
        aria-label={`Baixar PDF: ${forward.fileName}`}
        disabled={file.isPending}
        onClick={file.download}
      >
        Baixar PDF
      </Button>
      {file.error ? (
        <p role="alert" className="text-bad text-sm font-semibold">
          {forwardDownloadMessage(file.error)}
        </p>
      ) : null}
    </div>
  );
}

function forwardColumns(
  source: DocumentTriageSource,
): DataTableColumn<ForwardListItem>[] {
  return [
    {
      header: "Arquivo",
      cell: (forward) => (
        <span className="font-sans text-sm">{forward.fileName}</span>
      ),
    },
    {
      header: "Encaminhado em",
      cell: (forward) => formatRecifeFullDateTime(forward.forwardedAt),
    },
    {
      header: "Destino",
      cell: (forward) => (
        <StatusChip
          tone="neutral"
          label={forwardDestinationLabels[forward.destination]}
        />
      ),
    },
    {
      header: "Enviado por",
      cell: (forward) =>
        `Enviado por ${forwarderRoleLabels[forward.forwardedBy.role]}`,
    },
    {
      header: "Resumo",
      wide: true,
      cell: (forward) => (
        // Text only, line breaks kept: the summary comes from the PDF.
        <span className="font-sans whitespace-pre-line">
          {forward.summary
            ? summaryLines(forward.summary)
            : "Resumo indisponível."}
        </span>
      ),
    },
    {
      header: "Ações",
      wide: true,
      labelled: false,
      cell: (forward) => <ForwardFile source={source} forward={forward} />,
    },
  ];
}

export function ForwardList({
  source,
  box,
  readerRole,
}: {
  source: DocumentTriageSource;
  box: ForwardBox;
  readerRole: ForwardReaderRole;
}) {
  const titleId = useId();
  const [page, setPage] = useState(1);
  const query = useForwardList(source, box, page, readerRole);
  // Error before data: losing access hides what was already listed.
  const list = query.isError ? undefined : query.data;
  // Remembered so the page controls, and keyboard focus on them, stay while
  // another page loads. Its items never show under the previous number.
  const [knownTotal, setKnownTotal] = useState(0);
  if (list && list.totalPages !== knownTotal) setKnownTotal(list.totalPages);
  const totalPages = list?.totalPages ?? knownTotal;
  const label = box === "received" ? "Recebidos" : "Enviados por mim";

  return (
    <section aria-labelledby={titleId} className="grid min-w-0 gap-4">
      <h2 id={titleId} className="sr-only">
        {label}
      </h2>
      {query.isError ? (
        <TriageErrorState onRetry={() => void query.refetch()} />
      ) : !list ? (
        <TriageLoadingState />
      ) : list.items.length === 0 ? (
        <TriageEmptyState>Nenhum documento encaminhado.</TriageEmptyState>
      ) : (
        <DataTable
          label={label}
          columns={forwardColumns(source)}
          rows={list.items}
          rowKey={(forward) => forward.documentId}
        />
      )}
      {!query.isError && (totalPages > 1 || page > 1) ? (
        <nav
          aria-label="Páginas dos documentos encaminhados"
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
