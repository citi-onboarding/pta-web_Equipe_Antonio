import { queryOptions } from "@tanstack/react-query";

import type { ChurnRiskSource } from "../api/churn-risk-source";

export function churnRiskQueryOptions(
  source: ChurnRiskSource,
  role: "MANAGER" | "SELLER",
  userId: string,
) {
  return queryOptions({
    queryKey: ["churn-risk", source.kind, role, userId],
    queryFn: () => source.getList(),
  });
}
