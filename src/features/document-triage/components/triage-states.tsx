import { Button } from "@/shared/ui/button";

export function TriageLoadingState() {
  return (
    <p role="status" className="ui-loading-status text-ink-muted">
      Carregando…
    </p>
  );
}

/** A failed or invalid answer: never old data, never sample data. */
export function TriageErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p>Não foi possível carregar os dados.</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  );
}
