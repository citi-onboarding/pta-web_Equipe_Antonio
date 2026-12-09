import type { IconName } from "@/shared/ui/icon";
import type { StatusTone } from "@/shared/ui/status-chip";

import type { OrderStatus, OrderStatusChange } from "../types/order";

export const orderStatusPresentation = {
  DRAFT: { label: "Rascunho", tone: "neutral", icon: "pencil" },
  SENDING: { label: "Enviando", tone: "neutral", icon: "send" },
  SENT: { label: "Enviado ao ERP", tone: "ok", icon: "check" },
  SEND_ERROR: { label: "Erro de envio", tone: "bad", icon: "alert" },
  CREDIT_BLOCKED: { label: "Bloqueado por crédito", tone: "bad", icon: "lock" },
  AWAITING_FINANCE: {
    label: "Aguardando financeiro",
    tone: "warn",
    icon: "clock",
  },
  APPROVED: { label: "Aprovado", tone: "ok" },
  REJECTED: { label: "Recusado", tone: "bad" },
} satisfies Record<
  OrderStatus,
  { label: string; tone: StatusTone; icon?: IconName }
>;

export const orderHistoryRoleLabels = {
  SELLER: "Vendedor",
  MANAGER: "Gerente",
  FINANCE: "Financeiro",
  ADMIN: "Administrador",
} satisfies Record<OrderStatusChange["changedBy"]["role"], string>;
