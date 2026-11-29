export const SAMPLE_DATA_NOTICE =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

const buttonClass =
  "rounded-md border border-current px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";

/** Shown whenever sample figures are on screen. */
export function SampleDataNotice() {
  return (
    <p
      role="note"
      className="rounded-md border border-dashed border-current px-3 py-2 text-sm font-medium"
    >
      {SAMPLE_DATA_NOTICE}
    </p>
  );
}

export function LoadingState() {
  return (
    <p role="status" className="opacity-75">
      Carregando…
    </p>
  );
}

/** A failed or invalid response: never zeros, never sample figures. */
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p>Não foi possível carregar os dados.</p>
      <button type="button" className={buttonClass} onClick={onRetry}>
        Tentar novamente
      </button>
    </div>
  );
}
