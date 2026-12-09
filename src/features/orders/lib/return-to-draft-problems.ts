import { ApiError } from "@/shared/lib/api/errors";

import { orderProblem } from "./order-problems";

const unconfirmed =
  "Não foi possível confirmar a volta ao rascunho. Confira o status do pedido.";

// The 409 problem types the return answers, in the seller's words.
const conflictMessages = new Map<string, string>([
  [
    "order-erp-presence-unknown",
    "Ainda não dá para saber se o pedido está no ERP. Tente de novo em alguns minutos.",
  ],
  [
    "order-being-sent",
    "O pedido ainda está sendo enviado. Aguarde alguns segundos e tente de novo.",
  ],
  ["order-not-returnable", "Este pedido não pode voltar ao rascunho agora."],
]);

function conflictMessage(error: ApiError, isOwner: boolean): string {
  const type = orderProblem(error)?.type;
  if (type === "order-in-erp")
    return isOwner
      ? "O pedido está no ERP. Use Tentar de novo para registrá-lo."
      : "O pedido está no ERP e não pode voltar ao rascunho.";
  return (type && conflictMessages.get(type)) ?? unconfirmed;
}

/** A typed 503 is not the delivery switch, so the outcome stays unknown. */
function carriesProblemType(body: unknown): boolean {
  const type =
    body && typeof body === "object" && "type" in body ? body.type : undefined;
  return typeof type === "string" && type !== "" && type !== "about:blank";
}

export function returnToDraftMessage(error: Error, isOwner: boolean): string {
  if (!(error instanceof ApiError)) return unconfirmed;

  switch (error.status) {
    case 400:
    case 415:
      return "Não foi possível voltar o pedido ao rascunho.";
    case 403:
      return "Só o vendedor do cliente pode voltar este pedido ao rascunho.";
    case 404:
      return "Pedido não encontrado.";
    case 409:
      return conflictMessage(error, isOwner);
    case 429:
      return "Muitas tentativas. Aguarde um minuto.";
    case 503:
      return carriesProblemType(error.body)
        ? unconfirmed
        : "O envio de pedidos está desligado agora.";
    default:
      return unconfirmed;
  }
}
