import type { ApiClient } from "@/shared/lib/api/create-client";

import { churnContactSchema } from "../types/churn-risk";

export async function markContact(client: ApiClient, customerCode: string) {
  const contact = await client.request(
    `api/v1/churn-risk/${encodeURIComponent(customerCode)}/contact`,
    {
      method: "POST",
      schema: churnContactSchema,
    },
  );
  if (contact.customerCode !== customerCode) {
    throw new Error("Contact response customer does not match the request.");
  }
  return contact;
}
