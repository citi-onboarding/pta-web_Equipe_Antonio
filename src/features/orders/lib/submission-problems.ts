import { z } from "zod";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import {
  erpRefusalSchema,
  pricesChangedSchema,
  retryNotEligibleSchema,
  submitBlockedSchema,
  type BlockCredit,
  type BlockReason,
  type CustomerBlockReason,
  type PriceChange,
} from "../types/order-submission";
import { orderProblem } from "./order-problems";
import { importReviewReasons } from "./order-review";

/**
 * What a failed send means for the screen. It never carries the error or its
 * body; the only server text that leaves is the reason of an ERP refusal.
 */
export type SubmissionProblem =
  | { kind: "credit-blocked"; credit: BlockCredit }
  | { kind: "blocked"; reasons: BlockReason[]; credit: BlockCredit | null }
  | { kind: "not-eligible"; reasons: CustomerBlockReason[] }
  | {
      kind: "prices-changed";
      items: PriceChange[];
      newTotalCents: number;
      quote: string;
    }
  | { kind: "being-sent" }
  | { kind: "review-required"; message: string }
  | { kind: "import-review-required"; message: string }
  | { kind: "erp-refused"; detail: string; productCodes: string[] }
  | { kind: "refused"; message: string; reread: boolean }
  | { kind: "send-failed" }
  | { kind: "unconfirmed"; message: string; unexpectedStatus?: number }
  | { kind: "unexpected"; message: string; unexpectedStatus: number };

const uncertainMessage =
  "Não foi possível confirmar o envio. Confira o status antes de enviar de novo.";
// Sending is off on the server, or the ERP could not be read before sending:
// the order stays a draft either way.
const unavailableMessage =
  "O envio pelo portal está indisponível agora e nada foi enviado. Tente mais tarde ou envie o pedido pelo canal de sempre.";
const reviewMessage =
  "Confira as linhas marcadas para revisão antes de enviar.";
const orderChangedMessage = "O pedido mudou. Confira o status atual.";
const uncertainStatuses = new Set([408, 500, 502, 504]);

const importReviewSchema = z.object({ reason: z.enum(["missing", "stale"]) });

function refused(message: string, reread = true): SubmissionProblem {
  return { kind: "refused", message, reread };
}

function unexpected(status: number): SubmissionProblem {
  return {
    kind: "unexpected",
    message: "Não foi possível enviar o pedido.",
    unexpectedStatus: status,
  };
}

function conflict(error: ApiError): SubmissionProblem {
  switch (orderProblem(error)?.type) {
    case "order-submit-blocked": {
      const block = submitBlockedSchema.safeParse(error.body);
      if (!block.success) break;
      const { reasons, credit } = block.data;
      const overLimit = reasons.some((reason) => reason === "CREDIT_LIMIT");
      if (credit && reasons.every((reason) => reason === "CREDIT_LIMIT"))
        return { kind: "credit-blocked", credit };
      return { kind: "blocked", reasons, credit: overLimit ? credit : null };
    }
    case "customer-not-eligible": {
      const block = retryNotEligibleSchema.safeParse(error.body);
      if (!block.success) break;
      return { kind: "not-eligible", reasons: block.data.reasons };
    }
    case "order-prices-changed": {
      const change = pricesChangedSchema.safeParse(error.body);
      const quote = error.headers.get("Order-Price-Quote");
      if (!change.success || !quote) break;
      return { kind: "prices-changed", ...change.data, quote };
    }
    case "import-review-required": {
      const refusal = importReviewSchema.safeParse(error.body);
      if (!refusal.success) break;
      return {
        kind: "import-review-required",
        message: importReviewReasons[refusal.data.reason],
      };
    }
    case "order-being-sent":
      return { kind: "being-sent" };
    case "order-not-draft":
    case "order-not-retryable":
      return refused(orderChangedMessage);
    case "order-submission-stale":
      return refused(
        "O pedido mudou durante a conferência. Confira e envie de novo.",
      );
  }
  return unexpected(error.status);
}

function broken(error: ApiError): SubmissionProblem {
  const problem = orderProblem(error);
  if (problem?.type === "order-review-required")
    return { kind: "review-required", message: reviewMessage };
  if (problem?.type === "order-refused-by-erp") {
    const refusal = erpRefusalSchema.safeParse(error.body);
    return refusal.success
      ? {
          kind: "erp-refused",
          detail: refusal.data.detail,
          productCodes: refusal.data.productCodes ?? [],
        }
      : unexpected(error.status);
  }
  const codes = problem?.productCodes.join(", ");
  return refused(
    codes
      ? `Produto indisponível para pedido: ${codes}.`
      : "Não foi possível enviar o pedido. Confira os itens.",
  );
}

export function submissionProblem(error: Error): SubmissionProblem {
  if (error instanceof ApiContractError)
    return {
      kind: "unconfirmed",
      message: uncertainMessage,
      unexpectedStatus: error.status,
    };
  // Anything that is not an answer (network, timeout) may have reached the ERP.
  if (!(error instanceof ApiError) || uncertainStatuses.has(error.status))
    return { kind: "unconfirmed", message: uncertainMessage };

  switch (error.status) {
    case 403:
      return refused("Você não pode enviar este pedido.");
    case 404:
      return refused("Pedido não encontrado.");
    case 409:
      return conflict(error);
    case 422:
      return broken(error);
    case 429:
      return refused(
        "Muitas tentativas de envio. Aguarde um minuto e tente de novo.",
        false,
      );
    case 503:
      return orderProblem(error)?.type === "order-send-failed"
        ? { kind: "send-failed" }
        : { kind: "unconfirmed", message: unavailableMessage };
    default:
      return unexpected(error.status);
  }
}
