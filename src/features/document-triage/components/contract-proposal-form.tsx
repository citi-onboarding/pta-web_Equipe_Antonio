import type { Ref } from "react";

import type {
  ProposalFieldErrors,
  ProposalFormValues,
} from "../lib/contract-proposal-form";
import type {
  ContractProposal,
  ProposalEvidence,
} from "../types/contract-proposal";
import { Button } from "@/shared/ui/button";

type Field = keyof ProposalFormValues;

const fields: {
  key: Field;
  label: string;
  evidence: keyof ProposalEvidence;
  type?: string;
  inputMode?: "numeric" | "decimal";
}[] = [
  { key: "number", label: "Número do contrato", evidence: "number" },
  { key: "customerCode", label: "Código do cliente", evidence: "customer" },
  {
    key: "startsOn",
    label: "Início da vigência",
    evidence: "startsOn",
    type: "date",
  },
  { key: "endsOn", label: "Fim da vigência", evidence: "endsOn", type: "date" },
  {
    key: "noticeDays",
    label: "Aviso prévio (dias)",
    evidence: "noticeDays",
    inputMode: "numeric",
  },
  {
    key: "autoRenewal",
    label: "Renovação automática",
    evidence: "autoRenewal",
  },
  {
    key: "paymentTermsDays",
    label: "Prazo de pagamento (dias)",
    evidence: "paymentTermsDays",
    inputMode: "numeric",
  },
  {
    key: "minimumMonthly",
    label: "Volume mínimo mensal (R$)",
    evidence: "minimumMonthlyCents",
    inputMode: "decimal",
  },
  { key: "hasAmendment", label: "Tem aditivo", evidence: "hasAmendment" },
];

export function ContractProposalForm({
  proposal,
  values,
  errors = {},
  onChange,
  onSubmit,
  onDiscard,
  discardRef,
  busy = false,
}: {
  proposal: ContractProposal;
  values: ProposalFormValues;
  errors?: ProposalFieldErrors;
  onChange: (field: Field, value: string) => void;
  onSubmit: () => void;
  onDiscard: () => void;
  /** Lets the page return focus to `Descartar` when the question is cancelled. */
  discardRef?: Ref<HTMLButtonElement>;
  busy?: boolean;
}) {
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="grid min-w-0 gap-6"
    >
      {fields.map(({ key, label, evidence, type, inputMode }) => {
        const excerpt = proposal.evidence[evidence];
        const choice = key === "autoRenewal" || key === "hasAmendment";
        // The error, when there is one, then the excerpt the value came from.
        const describedBy = [
          errors[key] ? `proposal-${key}-error` : null,
          `proposal-${key}-excerpt`,
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={key}
            className="border-line bg-surface-raised grid min-w-0 gap-2 rounded-lg border p-4 md:grid-cols-2"
          >
            <div className="grid min-w-0 gap-2">
              {choice ? (
                <fieldset aria-describedby={describedBy}>
                  <legend className="font-display text-ink-muted font-semibold">
                    {label}
                  </legend>
                  <div className="flex gap-4">
                    {(["yes", "no"] as const).map((answer) => (
                      <label key={answer} className="flex items-center gap-2">
                        <input
                          name={key}
                          type="radio"
                          value={answer}
                          checked={values[key] === answer}
                          onChange={() => onChange(key, answer)}
                        />
                        {answer === "yes" ? "Sim" : "Não"}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : (
                <label
                  htmlFor={`proposal-${key}`}
                  className="font-display text-ink-muted font-semibold"
                >
                  {label}
                </label>
              )}
              {!choice && (
                <input
                  id={`proposal-${key}`}
                  name={key}
                  type={type ?? "text"}
                  inputMode={inputMode}
                  value={values[key]}
                  onChange={(event) => onChange(key, event.target.value)}
                  aria-invalid={!!errors[key]}
                  aria-describedby={describedBy}
                  className="border-line-forte bg-surface text-ink min-h-12 w-full min-w-0 rounded-md border px-3 tabular-nums"
                />
              )}
              {errors[key] && (
                <p
                  id={`proposal-${key}-error`}
                  role="alert"
                  className="text-bad"
                >
                  {errors[key]}
                </p>
              )}
              {key === "endsOn" &&
                proposal.endsOnCalculated &&
                values.endsOn === proposal.endsOn && (
                  <p>Calculado a partir da vigência em meses</p>
                )}
              {key === "noticeDays" && proposal.noticeDays === null && (
                <p className="text-ink-muted">
                  Sem aviso no PDF: se ficar vazio, valem 30 dias.
                </p>
              )}
            </div>
            <div
              id={`proposal-${key}-excerpt`}
              className="border-line text-ink-muted min-w-0 border-l pl-3"
            >
              <p className="font-display text-caption font-semibold">
                Trecho do PDF
              </p>
              <p>{excerpt ?? "Sem trecho no PDF."}</p>
              {key === "startsOn" && proposal.evidence.signedOn && (
                <p>{proposal.evidence.signedOn}</p>
              )}
              {key === "endsOn" && proposal.evidence.durationMonths && (
                <p>{proposal.evidence.durationMonths}</p>
              )}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={busy}>
          Confirmar e salvar
        </Button>
        <Button
          ref={discardRef}
          variant="secondary"
          disabled={busy}
          onClick={onDiscard}
        >
          Descartar
        </Button>
      </div>
    </form>
  );
}
