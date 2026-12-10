import type { ApiClient } from "@/shared/lib/api/create-client";

import type { NoticesResponse } from "../types/notices";
import { noticesResponseSchema } from "../types/notices";

/** Contract warnings from the shared notices endpoint, in server order. */
export async function getNotices(client: ApiClient): Promise<NoticesResponse> {
  const response = await client.request("api/v1/notices", {
    schema: noticesResponseSchema,
  });

  return {
    ...response,
    notices: response.notices.filter(
      ({ kind }) =>
        kind === "contract_notice" || kind === "contract_notice_overdue",
    ),
  };
}
