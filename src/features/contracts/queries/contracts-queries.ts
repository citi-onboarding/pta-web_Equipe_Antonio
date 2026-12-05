import { queryOptions } from "@tanstack/react-query";

import type { ContractsSource } from "../api/contracts-source";

/** The source kind keeps sample and real contracts apart in the cache. */
export function contractsQueryOptions(source: ContractsSource) {
  return queryOptions({
    queryKey: ["contracts", source.kind, "list"],
    queryFn: () => source.getContracts(),
  });
}
