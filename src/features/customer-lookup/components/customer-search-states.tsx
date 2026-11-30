export const CUSTOMER_SAMPLE_NOTICE =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

export function CustomerSampleNotice() {
  return (
    <p
      role="note"
      className="rounded-md border border-dashed border-current px-3 py-2 text-sm font-medium"
    >
      {CUSTOMER_SAMPLE_NOTICE}
    </p>
  );
}

export function CustomerLoadingState() {
  return (
    <p role="status" className="opacity-75">
      Carregando…
    </p>
  );
}

export function CustomerErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p>Não foi possível carregar os dados.</p>
      <button
        type="button"
        className="border-line-forte font-display text-ink hover:bg-surface-alt focus-visible:outline-azul rounded-md border px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={onRetry}
      >
        Tentar novamente
      </button>
    </div>
  );
}
