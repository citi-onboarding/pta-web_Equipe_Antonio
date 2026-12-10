import type { ApiClient } from "@/shared/lib/api/create-client";

import { documentForwardSchema } from "../types/document-forward";
import type { ForwardDestination } from "../types/document-forward";

/** Records the forward the person confirmed: 201 when new, 200 when repeated. */
export function forwardDocument(
  client: ApiClient,
  documentId: string,
  destination: ForwardDestination,
) {
  return client.request("api/v1/document-forwards", {
    method: "POST",
    body: { documentId, destination },
    schema: documentForwardSchema,
  });
}
