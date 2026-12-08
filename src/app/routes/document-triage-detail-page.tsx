import { useParams } from "react-router-dom";

import { DownloadPdfButton } from "@/features/document-triage/components/download-pdf-button";
import { TriageNotices } from "@/features/document-triage/components/triage-notices";
import { TriageResult } from "@/features/document-triage/components/triage-result";
import {
  TriageErrorState,
  TriageLoadingState,
  TriageRefusalState,
} from "@/features/document-triage/components/triage-states";
import { triageReadRefusal } from "@/features/document-triage/lib/read-refusal";
import { triageEyebrow } from "@/features/document-triage/lib/triage-labels";
import { useTriage } from "@/features/document-triage/queries/use-triage";
import { BackLink } from "@/shared/ui/back-link";
import { Eyebrow } from "@/shared/ui/page-heading";

import { useDocumentTriageSource } from "../document-triage-source";
import { navigation } from "../navigation";

export function DocumentTriageDetailPage() {
  const { id } = useParams<{ id: string }>();
  const source = useDocumentTriageSource();
  const query = useTriage(source, id ?? "");
  const refusal = query.error ? triageReadRefusal(query.error) : undefined;

  return (
    <div className="grid min-w-0 gap-6">
      <Eyebrow>{triageEyebrow}</Eyebrow>
      <TriageNotices isSample={source.kind === "example"} />
      <BackLink to={navigation.triage.path}>{navigation.triage.label}</BackLink>
      <div className="grid min-w-0 gap-4">
        <h1 className="font-display text-ink text-figure leading-tight font-bold">
          Resultado da triagem
        </h1>
        {/* Error before data: losing access hides what was already shown. */}
        {refusal ? (
          <TriageRefusalState>{refusal}</TriageRefusalState>
        ) : query.isError ? (
          <TriageErrorState onRetry={() => void query.refetch()} />
        ) : query.data ? (
          <TriageResult
            result={query.data}
            action={
              <DownloadPdfButton
                source={source}
                id={query.data.id}
                fileName={query.data.fileName}
              />
            }
          />
        ) : (
          <TriageLoadingState />
        )}
      </div>
    </div>
  );
}
