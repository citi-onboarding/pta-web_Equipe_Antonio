import type { ApiClient } from "@/shared/lib/api/create-client";

import { documentTriageResultSchema } from "../types/document-triage";

export function getTriage(client: ApiClient, id: string, signal?: AbortSignal) {
  return client.request(`api/v1/document-triage/${encodeURIComponent(id)}`, {
    signal,
    schema: documentTriageResultSchema,
  });
}
