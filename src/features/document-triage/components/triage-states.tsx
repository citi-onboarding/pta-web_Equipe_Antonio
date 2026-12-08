import type { ReactNode } from "react";

import { Button } from "@/shared/ui/button";

const box =
  "border-line bg-surface-raised shadow-card rounded-lg border p-4 sm:p-6";

export function TriageLoadingState() {
  return (
    <p role="status" className={`ui-loading-status text-ink-muted ${box}`}>
      Carregando…
    </p>
  );
}

export function TriageEmptyState({ children }: { children: ReactNode }) {
  return <p className={`text-ink-muted ${box}`}>{children}</p>;
}

/** A refusal that trying again would not change. */
export function TriageRefusalState({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className={box}>
      {children}
    </p>
  );
}

/** A failed or invalid answer: never old data, never sample data. */
export function TriageErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className={`flex flex-col items-start gap-3 ${box}`}>
      <p>Não foi possível carregar os dados.</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  );
}
