import type { ApiClient } from "@/shared/lib/api/create-client";

import { forwardListSchema } from "../types/document-forward";
import type { ForwardBox } from "../types/document-forward";

export function listForwards(
  client: ApiClient,
  box: ForwardBox,
  page: number,
  signal?: AbortSignal,
) {
  return client.request("api/v1/document-forwards", {
    params: { box, page },
    signal,
    schema: forwardListSchema,
  });
}
