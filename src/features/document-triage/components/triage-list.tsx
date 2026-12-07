import { useState } from "react";
import { Link } from "react-router-dom";

import { formatRecifeDateTime } from "@/shared/lib/datetime";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { customerLabel, documentTypeLabel } from "../lib/triage-labels";
import { triagePath } from "../lib/triage-path";
import { useTriageList } from "../queries/use-triage-list";
import type { DocumentTriageSummary } from "../types/document-triage";
import { DownloadPdfButton } from "./download-pdf-button";
import { TriageErrorState, TriageLoadingState } from "./triage-states";

/** The type, or the status in words: never color alone. */
function Outcome({ triage }: { triage: DocumentTriageSummary }) {
  if (triage.status === "unreadable") {
    return <StatusChip tone="warn" label="Não lido" />;
  }
  if (triage.status === "failed") {
    return <StatusChip tone="bad" label="Falhou" />;
  }
  return <span>{documentTypeLabel(triage.documentType)}</span>;
}

function TriageItem({
  source,
  triage,
}: {
  source: DocumentTriageSource;
  triage: DocumentTriageSummary;
}) {
  return (
    <li className="ui-list-item border-line bg-surface grid min-w-0 gap-2 rounded-md border p-4 break-words">
      <p className="font-semibold">{triage.fileName}</p>
      <div className="text-ink-muted flex flex-wrap items-center gap-3 text-sm">
        <span className="tabular-nums">
          {formatRecifeDateTime(triage.createdAt)}
        </span>
        <Outcome triage={triage} />
        <span>{customerLabel(triage.customer)}</span>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <Link
          to={triagePath(triage.id)}
          aria-label={`Ver resultado: ${triage.fileName}`}
          className="text-azul py-2 font-semibold underline underline-offset-4"
        >
          Ver resultado
        </Link>
        <DownloadPdfButton
          source={source}
          id={triage.id}
          fileName={triage.fileName}
        />
      </div>
    </li>
  );
}

export function TriageList({ source }: { source: DocumentTriageSource }) {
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
    <Card title="Triagens anteriores">
      {query.isError ? (
        <TriageErrorState onRetry={() => void query.refetch()} />
      ) : !list ? (
        <TriageLoadingState />
      ) : list.items.length === 0 ? (
        <p className="text-ink-muted">Nenhuma triagem ainda.</p>
      ) : (
        <ul className="grid gap-4">
          {list.items.map((triage) => (
            <TriageItem key={triage.id} source={source} triage={triage} />
          ))}
        </ul>
      )}
      {!query.isError && (totalPages > 1 || page > 1) ? (
        <nav
          aria-label="Páginas das triagens"
          className="mt-4 flex flex-wrap items-center gap-3"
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
            <span className="tabular-nums">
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
    </Card>
  );
}
