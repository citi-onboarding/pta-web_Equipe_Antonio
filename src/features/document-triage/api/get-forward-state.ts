import type { ApiClient } from "@/shared/lib/api/create-client";

import { forwardStateSchema } from "../types/document-forward";

/** Whether the reader may forward this triage, and what was already done. */
export function getForwardState(
  client: ApiClient,
  documentId: string,
  signal?: AbortSignal,
) {
  return client.request(
    `api/v1/document-forwards/${encodeURIComponent(documentId)}`,
    { signal, schema: forwardStateSchema },
  );
}
