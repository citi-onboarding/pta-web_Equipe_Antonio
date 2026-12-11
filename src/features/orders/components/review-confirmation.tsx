/**
 * The checkbox a seller ticks before sending a draft with lines to review.
 * `id` names the reason the send controls announce while it is unticked.
 */
export function ReviewConfirmation({
  id,
  confirmed,
  onChange,
}: {
  id: string;
  confirmed: boolean;
  onChange: (confirmed: boolean) => void;
}) {
  return (
    <div className="grid gap-1">
      <label className="text-ink flex min-h-9 items-center gap-2">
        <input
          type="checkbox"
          className="accent-azul size-5 shrink-0"
          checked={confirmed}
          onChange={(event) => onChange(event.target.checked)}
        />
        Revisei as linhas marcadas para revisão
      </label>
      {confirmed ? null : (
        <p id={id} className="text-ink-muted text-sm">
          Marque que revisou as linhas antes de enviar.
        </p>
      )}
    </div>
  );
}
