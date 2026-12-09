import { ApiError } from "@/shared/lib/api/errors";

import { orderProblem } from "./order-problems";

const unconfirmed =
  "Não foi possível confirmar a volta ao rascunho. Confira o status do pedido.";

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
      switch (orderProblem(error)?.type) {
        case "order-erp-presence-unknown":
          return "Ainda não dá para saber se o pedido está no ERP. Tente de novo em alguns minutos.";
        case "order-in-erp":
          return isOwner
            ? "O pedido está no ERP. Use Tentar de novo para registrá-lo."
            : "O pedido está no ERP e não pode voltar ao rascunho.";
        case "order-being-sent":
          return "O pedido ainda está sendo enviado. Aguarde alguns segundos e tente de novo.";
        case "order-not-returnable":
          return "Este pedido não pode voltar ao rascunho agora.";
        default:
          return unconfirmed;
      }
    case 429:
      return "Muitas tentativas. Aguarde um minuto.";
    case 503: {
      const body = error.body;
      const type =
        body && typeof body === "object" && "type" in body
          ? body.type
          : undefined;
      return typeof type === "string" && type !== "" && type !== "about:blank"
        ? unconfirmed
        : "O envio de pedidos está desligado agora.";
    }
    default:
      return unconfirmed;
  }
}
