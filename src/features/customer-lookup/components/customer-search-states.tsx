export const CUSTOMER_SAMPLE_NOTICE =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

export function CustomerSampleNotice() {
  return (
    <p
      role="note"
      className="border-line rounded-md border border-dashed px-3 py-2 text-sm font-medium"
    >
      {CUSTOMER_SAMPLE_NOTICE}
    </p>
  );
}

export function CustomerLoadingState() {
  return (
    <p role="status" className="ui-loading-status text-ink-muted">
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
        className="border-line-forte font-display text-ink hover:bg-surface-alt rounded-md border px-3 py-2 font-semibold"
        onClick={onRetry}
      >
        Tentar novamente
      </button>
    </div>
  );
}
