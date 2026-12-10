import type { ApiClient } from "@/shared/lib/api/create-client";

import type { ContractNoticesRole, NoticesResponse } from "../types/notices";
import { getExampleNotices } from "../lib/example-notices";
import { getNotices } from "./get-notices";

export type NoticesSource = {
  kind: "example" | "api";
  getNotices(): Promise<NoticesResponse>;
};

export function createApiNoticesSource(client: ApiClient): NoticesSource {
  return { kind: "api", getNotices: () => getNotices(client) };
}

export function createExampleNoticesSource(
  role: ContractNoticesRole,
  now: () => number = Date.now,
): NoticesSource {
  return {
    kind: "example",
    getNotices: () => getExampleNotices(role, now()),
  };
}
