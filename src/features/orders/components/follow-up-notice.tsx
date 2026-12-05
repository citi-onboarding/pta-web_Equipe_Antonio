import { Button } from "@/shared/ui/button";

import { OrderNotice } from "./order-notice";

/** For anyone reading the order: it only offers to read it again. */
export function FollowUpNotice({
  tooLong,
  stale,
  onRefresh,
}: {
  tooLong: boolean;
  stale: boolean;
  onRefresh: () => void;
}) {
  if (!tooLong && !stale) return null;
  return (
    <div className="grid justify-items-start gap-3">
      <OrderNotice tone="warn" role="alert">
        {tooLong ? <p>O envio está demorando mais que o esperado.</p> : null}
        {stale ? <p>Não foi possível atualizar o status.</p> : null}
      </OrderNotice>
      <Button variant="secondary" onClick={onRefresh}>
        Atualizar status
      </Button>
    </div>
  );
}
