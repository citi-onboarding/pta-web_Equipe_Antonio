import type { NewOrderReason } from "../types/customer-lookup";

export const newOrderReasonPhrase: Record<NewOrderReason, string> = {
  OVERDUE_RECEIVABLES: "o cliente tem títulos vencidos.",
  CUSTOMER_BLOCKED: "cliente Bloqueado no ERP.",
  CUSTOMER_INACTIVE: "cliente Inativo no ERP.",
};

export const newOrderReasonCopy: Record<NewOrderReason, string> = {
  OVERDUE_RECEIVABLES: `Novo pedido indisponível: ${newOrderReasonPhrase.OVERDUE_RECEIVABLES}`,
  CUSTOMER_BLOCKED: `Novo pedido indisponível: ${newOrderReasonPhrase.CUSTOMER_BLOCKED}`,
  CUSTOMER_INACTIVE: `Novo pedido indisponível: ${newOrderReasonPhrase.CUSTOMER_INACTIVE}`,
};
