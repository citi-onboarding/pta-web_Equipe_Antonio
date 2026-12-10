import { useId, useState } from "react";

import { Button } from "@/shared/ui/button";

import { justificationLimits } from "../types/finance";
import { OrderAlert } from "./order-notice";

const fieldClass =
  "border-line-forte bg-surface text-ink min-w-0 rounded-md border px-3 py-2";

/** The message for a text the server would refuse, on the trimmed text. */
function justificationError(text: string): string | null {
  const length = text.trim().length;
  if (length < justificationLimits.min)
    return `Escreva pelo menos ${justificationLimits.min} caracteres.`;
  if (length > justificationLimits.max)
    return `Use até ${justificationLimits.max} caracteres.`;
  return null;
}

/**
 * "Encaminhar ao financeiro": the justification is asked in the page itself.
 * The text is checked here before anything is sent; the server decides again.
 */
export function ForwardToFinancePanel({
  pending,
  failure,
  onSubmit,
}: {
  pending: boolean;
  /** The fixed message for the last failed forward, if there was one. */
  failure: string | null;
  onSubmit: (justification: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const fieldId = useId();
  const errorId = useId();
  const countId = useId();

  function submit() {
    const invalid = justificationError(text);
    setError(invalid);
    if (!invalid) onSubmit(text.trim());
  }

  return (
    <div className="grid min-w-0 justify-items-start gap-3">
      {failure ? <OrderAlert>{failure}</OrderAlert> : null}
      <Button
        variant={open ? "secondary" : "primary"}
        aria-expanded={open}
        aria-controls={fieldId}
        disabled={pending}
        onClick={() => setOpen((current) => !current)}
      >
        Encaminhar ao financeiro
      </Button>
      {open ? (
        <div id={fieldId} className="grid w-full min-w-0 gap-3">
          <label className="grid min-w-0 gap-1">
            <span className="font-display text-ink-muted text-sm font-semibold">
              Justificativa
            </span>
            <textarea
              className={`${fieldClass} min-h-28`}
              rows={4}
              value={text}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${errorId} ${countId}` : countId}
              onChange={(event) => {
                setText(event.target.value);
                setError(null);
              }}
            />
          </label>
          <p id={countId} className="text-ink-muted text-sm tabular-nums">
            {text.trim().length}/{justificationLimits.max} caracteres
          </p>
          {error ? (
            <p id={errorId} className="text-bad font-semibold">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Button disabled={pending} onClick={submit}>
              Enviar ao financeiro
            </Button>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
