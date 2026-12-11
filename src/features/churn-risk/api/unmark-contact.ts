import type { ApiClient } from "@/shared/lib/api/create-client";

import { churnContactClearedSchema } from "../types/churn-risk";

/** Needs the back with DELETE /api/v1/churn-risk/{customerCode}/contact. */
export async function unmarkContact(client: ApiClient, customerCode: string) {
  const cleared = await client.request(
    `api/v1/churn-risk/${encodeURIComponent(customerCode)}/contact`,
    {
      method: "DELETE",
      schema: churnContactClearedSchema,
    },
  );
  if (cleared.customerCode !== customerCode) {
    throw new Error("Unmark response customer does not match the request.");
  }
  return cleared;
}
