import type { ReactNode } from "react";

import { Button } from "@/shared/ui/button";
import { SampleNotice } from "@/shared/ui/sample-notice";

// Same behavior as the history load states; a feature cannot import another
// feature, so these live here until promoted to src/shared.

/** Shown whenever sample accounts are on screen. */
export function SampleUsersNotice() {
  return (
    <SampleNotice>
      Contas inventadas · a lista real ainda não está ligada.
    </SampleNotice>
  );
}

type QueryLike<TData> = {
  isError: boolean;
  data: TData | undefined;
  refetch: () => unknown;
};

/** Error first, then data, then loading: a failure never leaves a list up. */
export function QueryResult<TData>({
  query,
  children,
}: {
  query: QueryLike<TData>;
  children: (data: TData) => ReactNode;
}) {
  if (query.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p>Não foi possível carregar os usuários.</p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void query.refetch()}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }
  if (query.data !== undefined) {
    return <>{children(query.data)}</>;
  }
  return (
    <p role="status" className="ui-loading-status text-ink-muted">
      Carregando…
    </p>
  );
}
