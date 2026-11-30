import type { NewOrderReason } from "../types/customer-lookup";

export const newOrderReasonCopy: Record<NewOrderReason, string> = {
  OVERDUE_RECEIVABLES:
    "Novo pedido indisponível: o cliente tem títulos vencidos.",
  CUSTOMER_BLOCKED: "Novo pedido indisponível: cliente Bloqueado no ERP.",
  CUSTOMER_INACTIVE: "Novo pedido indisponível: cliente Inativo no ERP.",
};
