import { formatCents } from "@/shared/lib/currency";

import type { CreditSource } from "../types/order";
import type { BlockCredit, BlockReason } from "../types/order-submission";
import { reasonText } from "../lib/block-reason-text";
import { OrderAlert, OrderNotice } from "./order-notice";

function figures({ availableCents, totalCents, exceedsCents }: BlockCredit) {
  const exceeds =
    exceedsCents > 0 ? ` · passou ${formatCents(exceedsCents)}` : "";
  return `disponível ${formatCents(availableCents)} · pedido ${formatCents(totalCents)}${exceeds}`;
}

/**
 * The block for credit alone, as just refused or as the order stands today.
 * Current credit can change after the send. The source describes whether it
 * came from the ERP now or from the last synchronization.
 */
export function CreditBlockNotice({
  credit,
  today = false,
  source,
}: {
  credit: BlockCredit;
  today?: boolean;
  source?: CreditSource;
}) {
  const position =
    source === "synced"
      ? "Crédito da última sincronização, com os pedidos em trânsito"
      : source === "erp"
        ? "Crédito de agora, com os pedidos em trânsito"
        : "Crédito de hoje, sem os pedidos em trânsito";
  const heading = today
    ? `Bloqueado por crédito no envio. ${position}: `
    : "Bloqueado por crédito: ";
  return <OrderAlert>{heading + figures(credit)}</OrderAlert>;
}

/** A refusal with one line for each reason the server gave. */
export function BlockReasonsNotice({
  title,
  reasons,
  credit = null,
}: {
  title: string;
  reasons: readonly BlockReason[];
  credit?: BlockCredit | null;
}) {
  return (
    <OrderNotice tone="bad" role="alert">
      <p className="font-display font-bold">{title}</p>
      <ul className="grid gap-1 font-normal">
        {reasons.map((reason) => {
          const text =
            reason !== "CREDIT_LIMIT"
              ? reasonText[reason]
              : credit && `Acima do limite: ${figures(credit)}`;
          return text ? <li key={reason}>{text}</li> : null;
        })}
      </ul>
    </OrderNotice>
  );
}
