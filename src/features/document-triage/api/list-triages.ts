import type { ApiClient } from "@/shared/lib/api/create-client";

import { documentTriageListSchema } from "../types/document-triage";

export function listTriages(
  client: ApiClient,
  page: number,
  signal?: AbortSignal,
) {
  return client.request("api/v1/document-triage", {
    params: { page },
    signal,
    schema: documentTriageListSchema,
  });
}
