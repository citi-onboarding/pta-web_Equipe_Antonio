import type { ReactNode } from "react";

import { formatCnpj } from "@/shared/lib/format-cnpj";

import { triageHeading } from "../lib/triage-labels";
import type { DocumentTriageResult } from "../types/document-triage";
import { AgentSteps } from "./agent-steps";
import { ResultSection } from "./result-section";

/**
 * Everything the server sends is rendered as text: a document can carry
 * instructions or markup, and none of it may act. The optional seller action
 * requests a separate draft; rendering the triage alone does not write one.
 */
export function TriageResult({
  result,
  action,
}: {
  result: DocumentTriageResult;
  action?: ReactNode;
}) {
  const options = result.customer ? [] : result.customerOptions;

  return (
    <div className="grid min-w-0 gap-4">
      <div className="min-w-0 break-words">
        <h2 className="font-display text-ink text-2xl font-bold">
          {triageHeading(result)}
        </h2>
        <p className="text-ink-muted mt-1">{result.fileName}</p>
      </div>
      {result.reason ? (
        <ResultSection title="Motivo">
          <p>{result.reason}</p>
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
          <ul className="grid list-disc gap-2 pl-6">
            {result.observations.map((observation, index) => (
              <li key={index}>{observation}</li>
            ))}
          </ul>
        </ResultSection>
      ) : null}
      {result.steps.length > 0 ? <AgentSteps steps={result.steps} /> : null}
      {action}
    </div>
  );
}
