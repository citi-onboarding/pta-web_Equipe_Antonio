import { useLocation, useNavigate, useParams } from "react-router-dom";

import type { ContractsSource } from "@/features/contracts/api/contracts-source";
import type { DocumentTriageSource } from "@/features/document-triage/api/document-triage-source";
import { DownloadPdfButton } from "@/features/document-triage/components/download-pdf-button";
import { ProposeContractAction } from "@/features/document-triage/components/propose-contract-action";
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
import type { DocumentTriageResult } from "@/features/document-triage/types/document-triage";
import { BackLink } from "@/shared/ui/back-link";
import { Eyebrow } from "@/shared/ui/page-heading";

import { useContractsSource } from "../contracts-source";
import { useDocumentTriageSource } from "../document-triage-source";
import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";

/**
 * Only a manager may propose a contract, only from a classified contract with
 * an identified customer, and only when the saved contract would reach the
 * same list the manager is sent to: sample triages feed sample contracts and
 * API triages feed API contracts.
 */
function canProposeContract(
  role: PortalRole,
  result: DocumentTriageResult,
  triageKind: DocumentTriageSource["kind"],
  contractsKind: ContractsSource["kind"],
) {
  return (
    role === "MANAGER" &&
    result.status === "classified" &&
    result.documentType === "contract" &&
    result.customer !== null &&
    triageKind === contractsKind
  );
}

export function DocumentTriageDetailPage({ role }: { role: PortalRole }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const discarded =
    (location.state as { contractProposalDiscarded?: boolean } | null)
      ?.contractProposalDiscarded === true;
  const source = useDocumentTriageSource();
  const contractsSource = useContractsSource();
  const query = useTriage(source, id ?? "");
  const refusal = query.error ? triageReadRefusal(query.error) : undefined;
  const result = query.data;

  return (
    <div className="grid min-w-0 gap-6">
      <Eyebrow>{triageEyebrow}</Eyebrow>
      <TriageNotices isSample={source.kind === "example"} />
      <BackLink to={navigation.triage.path}>{navigation.triage.label}</BackLink>
      <div className="grid min-w-0 gap-4">
        <h1 className="font-display text-ink text-figure leading-tight font-bold">
          Resultado da triagem
        </h1>
        {discarded ? (
          <p
            role="status"
            className="border-ok bg-ok-bg text-ok rounded-md border px-3 py-2"
          >
            Proposta descartada. Nenhum contrato foi salvo.
          </p>
        ) : null}
        {/* Error before data: losing access hides what was already shown. */}
        {refusal ? (
          <TriageRefusalState>{refusal}</TriageRefusalState>
        ) : query.isError ? (
          <TriageErrorState onRetry={() => void query.refetch()} />
        ) : result ? (
          <TriageResult
            result={result}
            action={
              <div className="flex flex-wrap items-start gap-3">
                {canProposeContract(
                  role,
                  result,
                  source.kind,
                  contractsSource.kind,
                ) ? (
                  <ProposeContractAction
                    source={source}
                    triageId={result.id}
                    onProposed={(proposal) =>
                      void navigate(
                        `${navigation.triage.path}/${encodeURIComponent(result.id)}/contrato?proposta=${encodeURIComponent(proposal.id)}`,
                      )
                    }
                  />
                ) : null}
                <DownloadPdfButton
                  source={source}
                  id={result.id}
                  fileName={result.fileName}
                />
              </div>
            }
          />
        ) : (
          <TriageLoadingState />
        )}
      </div>
    </div>
  );
}
