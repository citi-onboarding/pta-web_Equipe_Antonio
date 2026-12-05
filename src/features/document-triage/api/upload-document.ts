import type { ApiClient } from "@/shared/lib/api/create-client";

import { documentTriageResultSchema } from "../types/document-triage";

/** The analysis may take a minute, far beyond the client's default. */
const UPLOAD_TIMEOUT_MS = 90_000;

/** Sends only the file; the answer is the finished triage. */
export function uploadDocument(client: ApiClient, file: File) {
  const body = new FormData();
  body.append("file", file);

  return client.request("api/v1/document-triage", {
    method: "POST",
    body,
    timeoutMs: UPLOAD_TIMEOUT_MS,
    schema: documentTriageResultSchema,
  });
}
