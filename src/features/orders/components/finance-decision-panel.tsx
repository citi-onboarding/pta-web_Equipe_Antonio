import { useEffect, useId, useRef, useState } from "react";

import { formatCents } from "@/shared/lib/currency";
import { Button } from "@/shared/ui/button";

import {
  boardNotice,
  canApproveWithinCeiling,
  formatExceededPercent,
} from "../lib/approval-ceiling";

import { authorizedByMaxLength, justificationLimits } from "../types/finance";

const fieldClass =
  "border-line-forte bg-surface text-ink min-w-0 rounded-md border px-3 py-2";
const labelClass = "font-display text-ink-muted text-sm font-semibold";

export type DecisionKind = "approve" | "reject";

function reasonError(text: string): string | null {
  const length = text.trim().length;
  if (length < justificationLimits.min)
    return `Escreva o motivo da recusa, com pelo menos ${justificationLimits.min} caracteres.`;
  if (length > justificationLimits.max)
    return `Use até ${justificationLimits.max} caracteres.`;
  return null;
}

/** "Aprovar" and "Recusar" of one queue row; the confirmation opens in place. */
export function FinanceDecisionPanel({
  customer,
  creditLimitCents,
  totalCents,
  exceedsBasisPoints,
  withinCeiling,
  open,
  busy,
  onOpen,
  onCancel,
  onApprove,
  onReject,
}: {
  customer: string;
  creditLimitCents: number;
  totalCents: number;
  exceedsBasisPoints: number | null;
  withinCeiling: boolean;
  open: DecisionKind | null;
  /** Another decision is in flight or waits for a read: nothing is accepted. */
  busy: boolean;
  onOpen: (kind: DecisionKind) => void;
  onCancel: () => void;
  onApprove: (authorizedBy: string) => void;
  onReject: (reason: string) => void;
}) {
  const [authorizedBy, setAuthorizedBy] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  // The field of the confirmation that just opened takes the focus.
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  function confirmApproval() {
    const text = authorizedBy.trim();
    if (text.length > authorizedByMaxLength) {
      setError(`Use até ${authorizedByMaxLength} caracteres.`);
      return;
    }
    setError(null);
    onApprove(text);
  }

  function confirmRejection() {
    const invalid = reasonError(reason);
    setError(invalid);
    if (!invalid) onReject(reason.trim());
  }

  const approvalAllowed = canApproveWithinCeiling(
    withinCeiling,
    exceedsBasisPoints,
  );
  const excessText =
    exceedsBasisPoints === null
      ? " · Sem limite de crédito"
      : exceedsBasisPoints > 0
        ? ` · Passa ${formatExceededPercent(exceedsBasisPoints)} do limite`
        : "";
  return (
    <div className="grid min-w-0 gap-3">
      <p className="sr-only tabular-nums">
        {`Limite ${formatCents(creditLimitCents)} · Pedido ${formatCents(totalCents)}${excessText}`}
      </p>
      {!approvalAllowed ? (
        <p role="note" className="text-ink text-sm font-semibold">
          {boardNotice(exceedsBasisPoints)}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!approvalAllowed ? (
          <span />
        ) : (
          <p className="text-ink-muted text-caption">
            Aprovar envia o pedido ao ERP.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          {approvalAllowed ? (
            <Button
              size="sm"
              aria-label={`Aprovar pedido de ${customer}`}
              aria-expanded={open === "approve"}
              disabled={busy}
              onClick={() => {
                setError(null);
                onOpen("approve");
              }}
            >
              Aprovar
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Recusar pedido de ${customer}`}
            aria-expanded={open === "reject"}
            disabled={busy}
            onClick={() => {
              setError(null);
              onOpen("reject");
            }}
          >
            Recusar
          </Button>
        </div>
      </div>
      {approvalAllowed && open === "approve" ? (
        <div className="fq-confirm grid min-w-0 gap-3">
          <label className="grid min-w-0 gap-1">
            <span className={labelClass}>Quem autorizou (opcional)</span>
            <input
              ref={field}
              type="text"
              className={fieldClass}
              value={authorizedBy}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => {
                setAuthorizedBy(event.target.value);
                setError(null);
              }}
            />
          </label>
          {error ? (
            <p id={errorId} className="text-bad font-semibold">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Button size="sm" disabled={busy} onClick={confirmApproval}>
              Confirmar aprovação
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={onCancel}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}
      {open === "reject" ? (
        <div className="fq-confirm grid min-w-0 gap-3">
          <label className="grid min-w-0 gap-1">
            <span className={labelClass}>Motivo da recusa</span>
            <textarea
              ref={field}
              className={`${fieldClass} min-h-24`}
              rows={3}
              value={reason}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => {
                setReason(event.target.value);
                setError(null);
              }}
            />
          </label>
          <p
            aria-hidden="true"
            className="text-ink-muted text-caption justify-self-end tabular-nums"
          >
            {reason.trim().length}/{justificationLimits.max}
          </p>
          {error ? (
            <p id={errorId} className="text-bad font-semibold">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Button size="sm" disabled={busy} onClick={confirmRejection}>
              Confirmar recusa
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={onCancel}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
