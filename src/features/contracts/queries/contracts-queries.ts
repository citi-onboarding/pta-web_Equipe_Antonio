import { queryOptions } from "@tanstack/react-query";

import type { ContractsSource } from "../api/contracts-source";
import type { NoticesSource } from "../api/notices-source";

/** The source kind keeps sample and real contracts apart in the cache. */
export function contractsQueryOptions(source: ContractsSource) {
  return queryOptions({
    queryKey: ["contracts", source.kind, "list"],
    queryFn: () => source.getContracts(),
  });
}

/** Keeps notice warnings in the contracts cache family for shared invalidation. */
export function noticesQueryOptions(source: NoticesSource) {
  return queryOptions({
    queryKey: ["contracts", source.kind, "notices"],
    queryFn: () => source.getNotices(),
  });
}
