import type { ReactNode } from "react";

import { Button } from "@/shared/ui/button";

export const SAMPLE_DATA_NOTICE =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

/** Shown whenever sample contracts are on screen. */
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

type QueryLike<TData> = {
  isError: boolean;
  data: TData | undefined;
  refetch: () => unknown;
};

/**
 * Error first, then data, then loading: a failed or invalid response never
 * shows rows loaded before, nor sample contracts.
 */
export function ContractsQueryResult<TData>({
  query,
  children,
}: {
  query: QueryLike<TData>;
  children: (data: TData) => ReactNode;
}) {
  if (query.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p>Não foi possível carregar os contratos.</p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void query.refetch()}
        >
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (query.data !== undefined) {
    return <>{children(query.data)}</>;
  }
  return (
    <p role="status" className="text-ink-muted">
      Carregando…
    </p>
  );
}
