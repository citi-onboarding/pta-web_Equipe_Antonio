import { useQuery } from "@tanstack/react-query";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { documentTriageDetailQueryOptions } from "./document-triage-queries";
import { useReportFailure } from "./use-report-failure";

/** One stored triage. */
export function useTriage(source: DocumentTriageSource, id: string) {
  const query = useQuery(documentTriageDetailQueryOptions(source, id));
  useReportFailure("detail", query.error);
  return query;
}
