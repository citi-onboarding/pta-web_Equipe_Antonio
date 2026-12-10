import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError } from "@/shared/lib/api/errors";

const DOWNLOAD_TIMEOUT_MS = 60_000;

/** A PDF from the API. Anything else answered with success is refused. */
export async function downloadPdf(client: ApiClient, path: string) {
  const blob = await client.requestBlob(path, {
    timeoutMs: DOWNLOAD_TIMEOUT_MS,
    headers: { Accept: "application/pdf, application/problem+json" },
  });

  if (!blob.type.startsWith("application/pdf")) {
    throw new ApiContractError("The downloaded file is not a PDF.", {
      status: 200,
      url: path,
      issues: [],
    });
  }

  return blob;
}

/** The original PDF of a triage. */
export function downloadDocument(client: ApiClient, id: string) {
  return downloadPdf(
    client,
    `api/v1/document-triage/${encodeURIComponent(id)}/file`,
  );
}
