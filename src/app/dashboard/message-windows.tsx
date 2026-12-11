import { useId, useState } from "react";

import { Button } from "@/shared/ui/button";

import { talkMessage, whatsAppLink } from "./agenda";
import type { MatterWithSeller } from "./agenda-panel";

export const textAreaClass =
  "border-line-forte bg-surface text-ink min-h-40 w-full rounded-md border p-3";
export const labelClass = "font-display text-ink-muted text-sm font-semibold";
export const primaryLinkClass =
  "ui-interactive ui-glow border-azul bg-azul text-on-azul hover:border-azul-hover hover:bg-azul-hover font-display inline-flex min-h-12 items-center justify-center gap-2 rounded-md border px-6 py-3 text-base font-bold";

/**
 * `Falar com`: an editable message and a WhatsApp link with no recipient.
 * The first text names only the company and the subject, because the link
 * puts it in the address of an external service. Nothing is sent from here.
 */
export function TalkToSeller({
  matter,
  onCancel,
}: {
  matter: MatterWithSeller;
  onCancel: () => void;
}) {
  const [text, setText] = useState(() => talkMessage(matter));
  const fieldId = useId();
  const noteId = useId();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor={fieldId} className={labelClass}>
          Revise o texto antes de enviar
        </label>
        <textarea
          id={fieldId}
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-describedby={noteId}
          className={textAreaClass}
        />
        <p id={noteId} className="text-ink-muted text-sm">
          O portal não envia nada sozinho. O WhatsApp abre numa nova aba com
          este texto, sem destinatário: escolha a conversa lá.
        </p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <a
          href={whatsAppLink(text)}
          target="_blank"
          rel="noopener noreferrer"
          className={primaryLinkClass}
        >
          Abrir no WhatsApp{" "}
          <span className="sr-only">(abre numa nova aba)</span>
        </a>
      </div>
    </div>
  );
}

type CopyResult = "copied" | "failed" | undefined;

/** `Resumo da semana`: the editable text and `Copiar resumo`. */
export function WeeklySummary({
  initialText,
  onCancel,
}: {
  initialText: string;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initialText);
  const [result, setResult] = useState<CopyResult>();
  const fieldId = useId();
  const noteId = useId();

  async function copy() {
    setResult(undefined);
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable.");
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor={fieldId} className={labelClass}>
          Revise antes de copiar
        </label>
        <textarea
          id={fieldId}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setResult(undefined);
          }}
          aria-describedby={noteId}
          className={textAreaClass}
        />
        <p id={noteId} className="text-ink-muted text-sm">
          O texto usa a semana escolhida no gráfico. Cole no WhatsApp ou no
          e-mail da diretoria.
        </p>
      </div>
      {/* Always mounted, so the result is announced when it appears. */}
      <p role="status" className="text-ok empty:hidden">
        {result === "copied" ? "Resumo copiado." : ""}
      </p>
      <div role="alert" className="text-bad empty:hidden">
        {result === "failed"
          ? "Não foi possível copiar. Selecione o texto e copie manualmente."
          : ""}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button onClick={() => void copy()}>Copiar resumo</Button>
      </div>
    </div>
  );
}
