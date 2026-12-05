import { Link, useParams } from "react-router-dom";

import { DownloadPdfButton } from "@/features/document-triage/components/download-pdf-button";
import { TriageNotices } from "@/features/document-triage/components/triage-notices";
import { TriageResult } from "@/features/document-triage/components/triage-result";
import {
  TriageErrorState,
  TriageLoadingState,
} from "@/features/document-triage/components/triage-states";
import { triageReadRefusal } from "@/features/document-triage/lib/read-refusal";
import { useTriage } from "@/features/document-triage/queries/use-triage";
import { PageHeading } from "@/shared/ui/page-heading";

import { useDocumentTriageSource } from "../document-triage-source";
import { navigation } from "../navigation";

export function DocumentTriageDetailPage() {
  const { id } = useParams<{ id: string }>();
  const source = useDocumentTriageSource();
  const query = useTriage(source, id ?? "");
  const refusal = query.error ? triageReadRefusal(query.error) : undefined;

  return (
    <div className="grid min-w-0 gap-6">
      <Link
        to={navigation.triage.path}
        className="text-azul w-fit font-semibold underline underline-offset-4"
      >
        ← {navigation.triage.label}
      </Link>
      <PageHeading title="Resultado da triagem" />
      <TriageNotices isSample={source.kind === "example"} />
      {/* Error before data: losing access hides what was already shown. */}
      {refusal ? (
        <p role="alert">{refusal}</p>
      ) : query.isError ? (
        <TriageErrorState onRetry={() => void query.refetch()} />
      ) : query.data ? (
        <>
          <TriageResult result={query.data} />
          <DownloadPdfButton
            source={source}
            id={query.data.id}
            fileName={query.data.fileName}
          />
        </>
      ) : (
        <TriageLoadingState />
      )}
    </div>
  );
}
