import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import {
  approvalNotEligibleSchema,
  approvalOverCeilingSchema,
  type ApprovalBlockReason,
} from "../types/finance";
import { erpRefusalSchema } from "../types/order-submission";
import { boardNotice } from "./approval-ceiling";
import { orderProblem } from "./order-problems";

export type FinanceAction = "forward" | "approve" | "reject";

/**
 * What a failed forward, approval or rejection means for the screen. It never
 * carries the error or its body; the only server text that leaves is the
 * reason of an ERP refusal.
 */
export type FinanceProblem =
  | { kind: "refused"; message: string }
  | { kind: "already-decided"; message: string; beingSent: boolean }
  | { kind: "not-eligible"; reasons: ApprovalBlockReason[] }
  | { kind: "over-ceiling"; message: string }
  | { kind: "erp-refused"; detail: string; productCodes: string[] }
  | { kind: "send-failed" }
  | { kind: "unconfirmed"; message: string }
  | { kind: "unexpected"; message: string };

const decided = "Este pedido já foi decidido.";
const uncertain: Record<FinanceAction, string> = {
  forward:
    "Não foi possível confirmar o encaminhamento. Confira o status do pedido.",
  approve:
    "Não foi possível confirmar a aprovação. Confira a fila antes de tentar de novo.",
  reject:
    "Não foi possível confirmar a recusa. Confira a fila antes de tentar de novo.",
};
const generic: Record<FinanceAction, string> = {
  forward: "Não foi possível encaminhar o pedido.",
  approve: "Não foi possível aprovar o pedido.",
  reject: "Não foi possível recusar o pedido.",
};
const badRequest: Record<FinanceAction, string> = {
  forward: "Confira a justificativa e tente de novo.",
  approve: "Confira o campo Quem autorizou e tente de novo.",
  reject: "Confira o motivo e tente de novo.",
};
const forbidden: Record<FinanceAction, string> = {
  forward: "Você não pode encaminhar este pedido.",
  approve: "Você não pode decidir este pedido.",
  reject: "Você não pode decidir este pedido.",
};
const tooMany: Record<FinanceAction, string> = {
  forward:
    "Muitos encaminhamentos em pouco tempo. Aguarde um minuto e tente de novo.",
  approve:
    "Muitas aprovações em pouco tempo. Aguarde um minuto e tente de novo.",
  reject: "Muitas recusas em pouco tempo. Aguarde um minuto e tente de novo.",
};
// Sending is off on the server: nothing was sent and the order stays in the
// queue, but the decisions still wait for a new read, as the send of an order.
const unavailable =
  "O envio pelo portal está indisponível agora e nada foi enviado. O pedido continua na fila.";
const uncertainStatuses = new Set([408, 500, 502, 504]);

function refused(message: string): FinanceProblem {
  return { kind: "refused", message };
}

function unexpected(action: FinanceAction): FinanceProblem {
  return { kind: "unexpected", message: generic[action] };
}

function conflict(action: FinanceAction, error: ApiError): FinanceProblem {
  const type = orderProblem(error)?.type;
  if (action === "forward" && type === "order-not-forwardable")
    return refused("Este pedido não pode ser encaminhado agora.");
  if (action !== "forward" && type === "order-not-awaiting-finance")
    return { kind: "already-decided", message: decided, beingSent: false };
  if (action === "approve" && type === "order-being-sent")
    return { kind: "already-decided", message: decided, beingSent: true };
  if (action === "approve" && type === "order-over-approval-ceiling") {
    const position = approvalOverCeilingSchema.safeParse(error.body);
    if (position.success)
      return {
        kind: "over-ceiling",
        message: boardNotice(position.data.exceedsBasisPoints),
      };
  }
  if (action === "approve" && type === "customer-not-eligible") {
    const block = approvalNotEligibleSchema.safeParse(error.body);
    if (block.success)
      return { kind: "not-eligible", reasons: block.data.reasons };
  }
  return unexpected(action);
}

function refusedByErp(action: FinanceAction, error: ApiError): FinanceProblem {
  if (orderProblem(error)?.type !== "order-refused-by-erp")
    return unexpected(action);
  const refusal = erpRefusalSchema.safeParse(error.body);
  return refusal.success
    ? {
        kind: "erp-refused",
        detail: refusal.data.detail,
        productCodes: refusal.data.productCodes ?? [],
      }
    : unexpected(action);
}

export function financeProblem(
  action: FinanceAction,
  error: Error,
): FinanceProblem {
  const unconfirmed: FinanceProblem = {
    kind: "unconfirmed",
    message: uncertain[action],
  };
  // Anything that is not an answer (network, timeout) may have reached the server.
  if (error instanceof ApiContractError) return unconfirmed;
  if (!(error instanceof ApiError) || uncertainStatuses.has(error.status))
    return unconfirmed;
  // Only an approval has a 503 of its own; any other one comes from the
  // infrastructure, and what happened to the order is unknown.
  if (action !== "approve" && error.status === 503) return unconfirmed;

  switch (error.status) {
    case 400:
      return refused(badRequest[action]);
    case 403:
      return refused(forbidden[action]);
    case 404:
      return refused("Pedido não encontrado.");
    case 409:
      return conflict(action, error);
    case 422:
      return action === "approve"
        ? refusedByErp(action, error)
        : unexpected(action);
    case 429:
      return refused(tooMany[action]);
    case 503:
      return orderProblem(error)?.type === "order-send-failed"
        ? { kind: "send-failed" }
        : { kind: "unconfirmed", message: unavailable };
    default:
      return unexpected(action);
  }
}

/**
 * The status to report of an answer the screen does not know: a status with
 * no meaning here, or a body outside the contract, which can mean the server
 * changed while the order was decided anyway. Only the status leaves, never
 * the body or the issues of the error.
 */
export function reportedStatus(
  problem: FinanceProblem,
  error: Error,
): number | null {
  if (error instanceof ApiContractError) return error.status;
  if (problem.kind === "unexpected" && error instanceof ApiError)
    return error.status;
  return null;
}
