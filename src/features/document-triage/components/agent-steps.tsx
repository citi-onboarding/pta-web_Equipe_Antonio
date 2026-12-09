import type { DocumentTriageResult } from "../types/document-triage";
import { ResultSection } from "./result-section";

/** What the agent did, in the server's order, for a person to check (US-023). */
export function AgentSteps({ steps }: Pick<DocumentTriageResult, "steps">) {
  return (
    <ResultSection title="Passos da análise">
      <ol className="numbered-steps">
        {steps.map((step, index) => (
          <li key={index}>{step.summary}</li>
        ))}
      </ol>
    </ResultSection>
  );
}
