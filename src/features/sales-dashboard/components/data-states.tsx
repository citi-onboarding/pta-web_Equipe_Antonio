import type { ReactNode } from "react";

export const SAMPLE_DATA_NOTICE =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

const buttonClass =
  "rounded-md border border-line-forte px-3 py-2 font-display font-semibold text-ink hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul";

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

type QueryLike<TData> = {
  isError: boolean;
  data: TData | undefined;
  refetch: () => unknown;
};

/**
 * Error first, then data, then loading: an error hides figures loaded before
 * (for example after a 401), and a new key shows loading, never another key's data.
 * `stateClassName` wraps the loading and error states, for grid placement.
 */
export function QueryResult<TData>({
  query,
  stateClassName,
  children,
}: {
  query: QueryLike<TData>;
  stateClassName?: string;
  children: (data: TData) => ReactNode;
}) {
  const wrap = (state: ReactNode) =>
    stateClassName ? <div className={stateClassName}>{state}</div> : state;
  if (query.isError) {
    return wrap(<ErrorState onRetry={() => void query.refetch()} />);
  }
  if (query.data !== undefined) {
    return <>{children(query.data)}</>;
  }
  return wrap(<LoadingState />);
}
