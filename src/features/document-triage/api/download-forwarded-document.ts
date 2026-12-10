import type { ApiClient } from "@/shared/lib/api/create-client";

import { downloadPdf } from "./download-document";

/** The PDF of a forward, only while it exists (404 outside, 410 once deleted). */
export function downloadForwardedDocument(client: ApiClient, id: string) {
  return downloadPdf(
    client,
    `api/v1/document-forwards/${encodeURIComponent(id)}/file`,
  );
}
