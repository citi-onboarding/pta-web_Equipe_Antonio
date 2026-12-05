import { formatCents } from "@/shared/lib/currency";

import type { BlockCredit, BlockReason } from "../types/order-submission";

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

/** The block for credit alone, as just refused or as the order stands today. */
export function CreditBlockNotice({
  credit,
  today = false,
}: {
  credit: BlockCredit;
  today?: boolean;
}) {
  const heading = today
    ? "Bloqueado por crédito. Hoje: "
    : "Bloqueado por crédito: ";
  return (
    <div role="alert" className="bg-bad-bg text-bad rounded-md p-4">
      <p className="font-semibold tabular-nums">
        <span aria-hidden="true">× </span>
        <span>{heading + figures(credit)}</span>
      </p>
    </div>
  );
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
    <div role="alert" className="bg-bad-bg text-bad grid gap-2 rounded-md p-4">
      <p className="font-display font-bold">
        <span aria-hidden="true">× </span>
        <span>{title}</span>
      </p>
      <ul className="grid gap-1">
        {reasons.map((reason) => {
          const text =
            reason !== "CREDIT_LIMIT"
              ? reasonText[reason]
              : credit && `Acima do limite: ${figures(credit)}`;
          return text ? (
            <li key={reason} className="tabular-nums">
              {text}
            </li>
          ) : null;
        })}
      </ul>
    </div>
  );
}
