import type { ReactNode } from "react";

import { Button } from "@/shared/ui/button";

// Same copy and behavior as the sales dashboard states; a feature cannot
// import another feature, so these live here until promoted to src/shared.
export const SAMPLE_DATA_NOTICE =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

/** Shown whenever sample figures are on screen. */
export function SampleDataNotice() {
  return (
    <p
      role="note"
      className="border-line rounded-md border border-dashed px-3 py-2 text-sm font-medium"
    >
      {SAMPLE_DATA_NOTICE}
    </p>
  );
}

function LoadingState() {
  return (
    <p role="status" className="text-ink-muted">
      Carregando…
    </p>
  );
}

/** A failed or invalid response: never zeros, never sample figures. */
function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p>Não foi possível carregar os dados.</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  );
}

type QueryLike<TData> = {
  isError: boolean;
  data: TData | undefined;
  refetch: () => unknown;
};

/** Error first, then data, then loading: a new key never shows another key's data. */
export function QueryResult<TData>({
  query,
  children,
}: {
  query: QueryLike<TData>;
  children: (data: TData) => ReactNode;
}) {
  if (query.isError) {
    return <ErrorState onRetry={() => void query.refetch()} />;
  }
  if (query.data !== undefined) {
    return <>{children(query.data)}</>;
  }
  return <LoadingState />;
}
