import { ApiError } from "@/shared/lib/api/errors";

/** Answers to reading a triage where trying again cannot help. */
export function triageReadRefusal(error: Error): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 403) return "Você não tem acesso a esta triagem.";
  // The server answers 404 for another person's triage, 400 for a bad id.
  if (error.status === 400 || error.status === 404)
    return "Triagem não encontrada.";
  return undefined;
}
