import { useId, useState } from "react";

import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";
import type { OrderImport } from "@/shared/lib/order-import";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

import type {
  ImportReviewInput,
  LineDecisionInput,
} from "../api/save-import-review";
import type { OrderItem } from "../types/order";

type Line = OrderImport["lines"][number];

// The value of a line's field: a product code, or one of these two.
const undecided = "";
const excluded = "exclude";

const statuses = {
  matched: { tone: "ok", label: "Correspondência encontrada" },
  needs_review: { tone: "warn", label: "Para revisar" },
  not_found: { tone: "warn", label: "Não encontrada" },
} as const;

/** The stored decision, or inclusion of a matched line, as a field value. */
function initialChoice(line: Line): string {
  if (line.decision === "excluded") return excluded;
  if (line.decision === "included") return line.decidedProductCode ?? undecided;
  return line.status === "matched"
    ? (line.productCode ?? undecided)
    : undecided;
}

export function ImportLinesPanel({
  lines,
  review,
  items,
  editable,
  waiting,
  unsaved,
  saving,
  failure,
  onConclude,
}: {
  lines: OrderImport["lines"];
  review: OrderImport["review"];
  items: readonly OrderItem[];
  /** False once the order cannot change: decisions show without controls. */
  editable: boolean;
  /** Items or lines are being saved or read: concluding waits. */
  waiting: boolean;
  /** A quantity typed on the page is not confirmed by the server yet. */
  unsaved: boolean;
  saving: boolean;
  failure: string | null;
  onConclude: (review: ImportReviewInput) => void;
}) {
  const [choices, setChoices] = useState<Record<number, string>>({});
  const fieldId = useId();
  if (lines.length === 0) return null;

  const names = new Map(
    items.map((item) => [
      item.productCode,
      `${item.productCode} · ${item.description}`,
    ]),
  );
  // A product that left the order cannot stay chosen.
  const choiceOf = (line: Line) => {
    const value = choices[line.lineNumber] ?? initialChoice(line);
    return value === excluded || names.has(value) ? value : undecided;
  };
  const pending = lines.some((line) => choiceOf(line) === undecided);
  const blockedReason = unsaved
    ? "Aguarde salvar ou corrija as quantidades antes de concluir a revisão."
    : pending
      ? "Decida todas as linhas para concluir a revisão."
      : null;
  const reasonId = `${fieldId}-reason`;

  function conclude() {
    onConclude({
      items: items.map(({ productCode, quantity }) => ({
        productCode,
        quantity,
      })),
      lines: lines.map((line): LineDecisionInput => {
        const { lineNumber } = line;
        const value = choiceOf(line);
        return value === excluded
          ? { lineNumber, decision: "excluded" }
          : { lineNumber, decision: "included", productCode: value };
      }),
    });
  }

  return (
    <Card title="Linhas do PDF para revisar">
      <ol className="grid gap-3">
        {lines.map((line) => {
          const id = `${fieldId}-${line.lineNumber}`;
          const choice = choiceOf(line);
          const suggestion = line.productCode;
          return (
            <li
              key={line.lineNumber}
              className="border-line grid gap-2 border-b pb-3 last:border-0 last:pb-0"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold tabular-nums">
                  Linha {line.lineNumber}
                </span>
                <StatusChip {...statuses[line.status]} />
              </div>
              <p className="break-words">
                {line.printedText ?? "Texto do PDF não está mais disponível."}
              </p>
              {suggestion ? (
                <p className="text-ink-muted text-sm break-words">
                  Produto sugerido: {names.get(suggestion) ?? suggestion}
                </p>
              ) : null}
              {suggestion && !names.has(suggestion) ? (
                <p className="text-ink-muted text-sm break-words">
                  O produto sugerido {suggestion} não está no pedido.
                  Acrescente-o antes de incluir a linha.
                </p>
              ) : null}
              {editable ? (
                <div className="grid min-w-0 gap-1">
                  <label htmlFor={id} className="text-sm font-semibold">
                    Decisão da linha {line.lineNumber}
                  </label>
                  <select
                    id={id}
                    className="border-line-forte bg-surface text-ink min-h-12 w-full min-w-0 rounded-md border px-3"
                    value={choice}
                    onChange={(event) =>
                      setChoices((previous) => ({
                        ...previous,
                        [line.lineNumber]: event.target.value,
                      }))
                    }
                  >
                    <option value={undecided}>Escolha</option>
                    {items.map((item) => (
                      <option key={item.productCode} value={item.productCode}>
                        Incluir: {names.get(item.productCode)}
                      </option>
                    ))}
                    <option value={excluded}>Não incluir no pedido</option>
                  </select>
                </div>
              ) : (
                <p className="text-sm font-semibold break-words">
                  {line.decision === "included" && line.decidedProductCode
                    ? `Incluída: ${line.decidedProductCode}`
                    : line.decision === "excluded"
                      ? "Não incluída no pedido"
                      : "Sem decisão"}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-3 grid justify-items-start gap-2">
        {review ? (
          <p className="text-sm font-semibold">
            {review.current
              ? `Revisão feita em ${formatRecifeDateTime(parseAbsolute(review.reviewedAt))}`
              : "A revisão está desatualizada: os itens mudaram."}
          </p>
        ) : null}
        {failure ? <p role="alert">{failure}</p> : null}
        {editable ? (
          <>
            <Button
              variant="secondary"
              disabled={blockedReason !== null}
              busy={saving || waiting}
              aria-describedby={blockedReason ? reasonId : undefined}
              onClick={conclude}
            >
              Concluir revisão
            </Button>
            {blockedReason ? (
              <p id={reasonId} className="text-ink-muted text-sm">
                {blockedReason}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </Card>
  );
}
