import { ApiError } from "@/shared/lib/api/errors";

import { isAiSpendLimit } from "./ai-spend-limit";

/** Answers that say for certain why the document was not accepted. */
const refusals: Record<number, string> = {
  400: "O envio não foi aceito. Escolha o arquivo novamente.",
  403: "Você não tem acesso à triagem de documentos.",
  413: "O arquivo passa do limite de tamanho ou de páginas.",
  415: "O arquivo não é um PDF válido.",
  429: "Você atingiu o limite de envios por hora. Tente novamente mais tarde.",
  503: "A triagem está indisponível agora. Tente mais tarde.",
};

export function uploadRefusal(error: Error): string | undefined {
  if (isAiSpendLimit(error))
    return "Limite de uso da IA atingido. Avise o administrador.";
  return error instanceof ApiError ? refusals[error.status] : undefined;
}

/** Without a known refusal the server may have stored the document. */
export function uploadFailureMessage(error: Error): string {
  return (
    uploadRefusal(error) ??
    "Não foi possível confirmar o envio. Confira a lista antes de enviar de novo."
  );
}
