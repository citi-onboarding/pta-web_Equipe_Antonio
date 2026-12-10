import { z } from "zod";

import { ApiError } from "@/shared/lib/api/errors";

const problemBase = "https://node-boilerplate.dev/problems/";
const problemSchema = z.object({ type: z.string() });

const unconfirmed =
  "Não foi possível confirmar o encaminhamento. Confira em Documentos encaminhados.";

/** The type of a problem the portal API describes, without its base address. */
function problemType(error: ApiError) {
  const parsed = problemSchema.safeParse(error.body);
  if (!parsed.success || !parsed.data.type.startsWith(problemBase))
    return undefined;
  return parsed.data.type.slice(problemBase.length);
}

/**
 * What to tell the person when confirming a forward fails. Fixed texts only:
 * the server's detail can carry what the document said.
 */
export function forwardMessage(error: Error): string {
  if (!(error instanceof ApiError)) return unconfirmed;
  if (error.status === 400 || error.status === 415)
    return "Não foi possível encaminhar o documento.";
  if (error.status === 403) return "Você não pode encaminhar documentos.";
  if (error.status === 404)
    return "Este documento não pode ser encaminhado por você.";
  if (error.status === 429) return "Muitas tentativas. Aguarde um minuto.";
  if (error.status === 409) {
    const type = problemType(error);
    if (type === "document-not-forwardable")
      return "Só documentos classificados como outro podem ser encaminhados.";
    if (type === "document-already-forwarded")
      return "Este documento já foi encaminhado para outro destino.";
  }
  return unconfirmed;
}

/** The PDF of a forward is gone after 90 days; it may also be out of reach. */
export function forwardDownloadMessage(error: Error): string {
  if (error instanceof ApiError && error.status === 410)
    return "PDF indisponível: apagado depois de 90 dias.";
  if (error instanceof ApiError && error.status === 404)
    return "Documento não encontrado.";
  return "Não foi possível baixar o PDF.";
}

/** The server says someone already chose a destination for this document. */
export function isAlreadyForwarded(error: Error): boolean {
  return (
    error instanceof ApiError &&
    error.status === 409 &&
    problemType(error) === "document-already-forwarded"
  );
}
