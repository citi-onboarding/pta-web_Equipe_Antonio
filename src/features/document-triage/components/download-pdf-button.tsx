import { ApiError } from "@/shared/lib/api/errors";
import { Button } from "@/shared/ui/button";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { useDownloadDocument } from "../queries/use-download-document";

function failureMessage(error: Error) {
  return error instanceof ApiError && error.status === 404
    ? "Triagem não encontrada."
    : "Não foi possível baixar o PDF.";
}

export function DownloadPdfButton({
  source,
  id,
  fileName,
  variant = "secondary",
}: {
  source: DocumentTriageSource;
  id: string;
  fileName: string;
  /** `link` sits beside links, as in a table row. */
  variant?: "secondary" | "link";
}) {
  const file = useDownloadDocument({ source, id, fileName });

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant={variant}
        size="sm"
        className={variant === "secondary" ? "min-h-10 px-4" : ""}
        aria-label={`Baixar PDF: ${fileName}`}
        disabled={file.isPending}
        onClick={file.download}
      >
        Baixar PDF
      </Button>
      {file.error ? (
        <p role="alert" className="text-bad text-sm font-semibold">
          {failureMessage(file.error)}
        </p>
      ) : null}
    </div>
  );
}
