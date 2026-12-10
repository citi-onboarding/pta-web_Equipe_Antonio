import type { BlockReason } from "../types/order-submission";

export const reasonText = {
  OVERDUE_RECEIVABLES: "O cliente tem título vencido.",
  CUSTOMER_INACTIVE: "O cliente está inativo no ERP.",
  CUSTOMER_BLOCKED: "O cliente está bloqueado no ERP.",
  CUSTOMER_NOT_FOUND: "O cliente não foi encontrado no ERP.",
} satisfies Record<Exclude<BlockReason, "CREDIT_LIMIT">, string>;
