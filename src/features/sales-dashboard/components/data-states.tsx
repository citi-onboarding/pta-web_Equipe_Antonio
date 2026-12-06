import type { ReactNode } from "react";

export const SAMPLE_DATA_NOTICE =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

const buttonClass =
  "rounded-md border border-line-forte px-3 py-2 font-display font-semibold text-ink hover:bg-surface-alt";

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

export function LoadingState() {
  return (
    <p role="status" className="text-ink-muted">
      Carregando…
    </p>
  );
}

/** A week the source reports without data: not a failure, nothing to retry. */
export function NoDataState() {
  return (
    <p role="status" className="text-ink-muted">
      Sem dados para esta semana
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
 * With `noData`, the error is a known answer without data and shows
 * `NoDataState` instead of the error state.
 * `stateClassName` wraps the loading, error and no-data states, for grid placement.
 */
export function QueryResult<TData>({
  query,
  noData = false,
  stateClassName,
  children,
}: {
  query: QueryLike<TData>;
  noData?: boolean;
  stateClassName?: string;
  children: (data: TData) => ReactNode;
}) {
  const wrap = (state: ReactNode) =>
    stateClassName ? <div className={stateClassName}>{state}</div> : state;
  if (query.isError) {
    return wrap(
      noData ? (
        <NoDataState />
      ) : (
        <ErrorState onRetry={() => void query.refetch()} />
      ),
    );
  }
  if (query.data !== undefined) {
    return <>{children(query.data)}</>;
  }
  return wrap(<LoadingState />);
}
