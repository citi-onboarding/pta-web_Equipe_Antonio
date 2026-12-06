import { useEffect, useRef } from "react";

import { Button } from "@/shared/ui/button";

import { OrderNotice } from "./order-notice";

/**
 * Shown when the seller tries to leave while a quantity is not saved yet. The
 * page leaves on its own once the save is confirmed; until then the seller
 * may stay or leave without it.
 */
export function LeaveWhileSavingNotice({
  onStay,
  onLeave,
}: {
  onStay: () => void;
  onLeave: () => void;
}) {
  const region = useRef<HTMLDivElement>(null);
  // The link the seller activated is gone from view; the notice takes focus.
  useEffect(() => region.current?.focus(), []);

  return (
    <div ref={region} tabIndex={-1} className="grid min-w-0 gap-3">
      <OrderNotice tone="warn" role="alert">
        <p>Ainda estamos salvando o pedido.</p>
        <p className="font-normal">
          A página sai assim que a quantidade alterada for salva. Se sair agora,
          ela pode não ficar salva.
        </p>
      </OrderNotice>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={onStay}>
          Continuar no pedido
        </Button>
        <Button variant="secondary" onClick={onLeave}>
          Sair sem salvar
        </Button>
      </div>
    </div>
  );
}
