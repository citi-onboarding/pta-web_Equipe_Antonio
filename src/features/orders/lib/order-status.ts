import type { OrderStatus, OrderStatusChange } from "../types/order";

export const orderStatusPresentation = {
  DRAFT: { label: "Rascunho", tone: "neutral" },
  SENDING: { label: "Enviando", tone: "neutral" },
  SENT: { label: "Enviado ao ERP", tone: "ok" },
  SEND_ERROR: { label: "Erro de envio", tone: "bad" },
  CREDIT_BLOCKED: { label: "Bloqueado por crédito", tone: "bad" },
  AWAITING_FINANCE: { label: "Aguardando financeiro", tone: "warn" },
  APPROVED: { label: "Aprovado", tone: "ok" },
  REJECTED: { label: "Recusado", tone: "bad" },
} satisfies Record<
  OrderStatus,
  { label: string; tone: "ok" | "warn" | "bad" | "neutral" }
>;

export const orderHistoryRoleLabels = {
  SELLER: "Vendedor",
  MANAGER: "Gerente",
  FINANCE: "Financeiro",
  ADMIN: "Administrador",
} satisfies Record<OrderStatusChange["changedBy"]["role"], string>;
