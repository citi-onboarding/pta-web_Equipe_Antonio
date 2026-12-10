import { useQuery } from "@tanstack/react-query";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { forwardStateQueryOptions } from "./document-triage-queries";
import { useReportFailure } from "./use-report-failure";

/**
 * What the server says about forwarding one triage for this reader. It is read
 * only when `enabled`: an order or an unreadable file has nothing to forward.
 */
export function useForwardState(
  source: DocumentTriageSource,
  id: string,
  enabled: boolean,
) {
  const query = useQuery({
    ...forwardStateQueryOptions(source, id),
    enabled,
  });
  useReportFailure("forward-state", query.error);
  return query;
}
