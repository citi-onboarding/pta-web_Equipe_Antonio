import { z } from "zod";

import { ApiError } from "@/shared/lib/api/errors";

export const problemBase = "https://node-boilerplate.dev/problems/";
const orderProblemSchema = z.object({
  type: z.string(),
  productCodes: z.array(z.string()).optional(),
});

/** The type and product codes of a problem the portal API describes. */
export function orderProblem(error: Error) {
  if (!(error instanceof ApiError)) return undefined;
  const parsed = orderProblemSchema.safeParse(error.body);
  if (!parsed.success || !parsed.data.type.startsWith(problemBase))
    return undefined;
  return {
    type: parsed.data.type.slice(problemBase.length),
    productCodes: parsed.data.productCodes ?? [],
  };
}

/** The server refused the draft because the customer cannot buy now. */
export function isCustomerNotEligible(error: Error): boolean {
  return orderProblem(error)?.type === "customer-not-eligible";
}

export function isOrderAccessError(
  error: Error,
): error is ApiError & { status: 403 | 404 } {
  return (
    error instanceof ApiError && (error.status === 403 || error.status === 404)
  );
}

export function isUnconfirmedReplacement(error: Error): boolean {
  return (
    !(error instanceof ApiError) || error.status === 408 || error.status >= 500
  );
}

/** Whether the order must be read again to show what the server now holds. */
export function needsOrderRead(error: Error): boolean {
  return (
    isOrderAccessError(error) ||
    isUnconfirmedReplacement(error) ||
    (error instanceof ApiError && error.status === 409)
  );
}

export function saveErrorMessage(error: Error): string {
  if (error instanceof ApiError && error.status === 403)
    return "Você não tem acesso a este pedido.";
  if (error instanceof ApiError && error.status === 404)
    return "Pedido não encontrado.";
  if (isUnconfirmedReplacement(error))
    return "Não foi possível confirmar se o pedido foi salvo.";
  const problem = orderProblem(error);
  const codes = problem?.productCodes.join(", ");
  if (problem?.type === "order-not-draft")
    return "O pedido não aceita mais alterações.";
  if (problem?.type === "product-not-available" && codes)
    return `Produto indisponível para pedido: ${codes}.`;
  if (problem?.type === "quantity-too-large" && codes)
    return `A quantidade total passa de 9.999: ${codes}.`;
  return "Não foi possível salvar o pedido. Confira os itens e tente novamente.";
}
