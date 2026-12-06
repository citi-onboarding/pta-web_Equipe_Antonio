import { formatCents } from "@/shared/lib/currency";

import type { BlockCredit, BlockReason } from "../types/order-submission";
import { OrderAlert, OrderNotice } from "./order-notice";

const reasonText = {
  OVERDUE_RECEIVABLES: "O cliente tem título vencido.",
  CUSTOMER_INACTIVE: "O cliente está inativo no ERP.",
  CUSTOMER_BLOCKED: "O cliente está bloqueado no ERP.",
  CUSTOMER_NOT_FOUND: "O cliente não foi encontrado no ERP.",
} satisfies Record<Exclude<BlockReason, "CREDIT_LIMIT">, string>;

function figures({ availableCents, totalCents, exceedsCents }: BlockCredit) {
  const exceeds =
    exceedsCents > 0 ? ` · passou ${formatCents(exceedsCents)}` : "";
  return `disponível ${formatCents(availableCents)} · pedido ${formatCents(totalCents)}${exceeds}`;
}

/**
 * The block for credit alone, as just refused or as the order stands today.
 * Today's credit leaves out orders in transit, so it may differ from the
 * figures of the send, which are the ones that decided.
 */
export function CreditBlockNotice({
  credit,
  today = false,
}: {
  credit: BlockCredit;
  today?: boolean;
}) {
  const heading = today
    ? "Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: "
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
