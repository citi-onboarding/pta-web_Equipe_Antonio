import type { ReactNode } from "react";

import { formatCnpj } from "@/shared/lib/format-cnpj";

import { summaryLines } from "../lib/summary-lines";
import { triageHeading } from "../lib/triage-labels";
import { forwardDestinationLabels } from "../types/document-forward";
import type { DocumentTriageResult } from "../types/document-triage";
import { AgentSteps } from "./agent-steps";
import { ResultSection } from "./result-section";

/**
 * Everything the server sends is rendered as text: a document can carry
 * instructions or markup, and none of it may act. The optional seller or
 * manager action requests a separate draft or contract proposal; rendering the
 * triage alone writes neither.
 */
export function TriageResult({
  result,
  action,
}: {
  result: DocumentTriageResult;
  /** What can be done with the file, beside its name. */
  action?: ReactNode;
}) {
  const options = result.customer ? [] : result.customerOptions;
  const isOther =
    result.status === "classified" && result.documentType === "other";
  const suggestion = result.forwarding?.suggestedDestination ?? null;

  return (
    <div className="grid min-w-0 gap-4">
      <header className="border-line bg-surface-raised shadow-card grid min-w-0 gap-2 rounded-lg border p-4 break-words sm:p-6">
        <h2 className="font-display text-ink text-figure leading-tight font-extrabold">
          {triageHeading(result)}
        </h2>
        <p className="text-ink-muted">{result.fileName}</p>
        {action}
      </header>
      <div className="card-columns">
        {result.reason ? (
          <ResultSection title="Motivo">
            <p>{result.reason}</p>
          </ResultSection>
        ) : null}
        {isOther ? (
          <ResultSection title="Resumo">
            {/* Text only, line breaks kept: the summary comes from the PDF. */}
            <p className="whitespace-pre-line">
              {result.forwarding?.summary
                ? summaryLines(result.forwarding.summary)
                : "Resumo indisponível."}
            </p>
            {suggestion ? (
              <p className="text-ink-muted mt-3 text-sm">
                Sugestão da IA: {forwardDestinationLabels[suggestion]}
              </p>
            ) : null}
          </ResultSection>
        ) : null}
        {options.length > 0 ? (
          <ResultSection title="Opções de cliente">
            <ul className="grid gap-3">
              {options.map((option) => (
                <li key={option.code}>
                  <p className="font-semibold">{option.companyName}</p>
                  <p className="text-ink-muted text-sm tabular-nums">
                    {option.code} · CNPJ {formatCnpj(option.cnpj)}
                  </p>
                </li>
              ))}
            </ul>
          </ResultSection>
        ) : null}
        {result.observations.length > 0 ? (
          <ResultSection title="Observações">
            <ul
              className={`grid gap-2 ${result.observations.length > 1 ? "list-disc pl-6" : ""}`}
            >
              {result.observations.map((observation, index) => (
                <li key={index}>{observation}</li>
              ))}
            </ul>
          </ResultSection>
        ) : null}
        {result.steps.length > 0 ? <AgentSteps steps={result.steps} /> : null}
      </div>
    </div>
  );
}
