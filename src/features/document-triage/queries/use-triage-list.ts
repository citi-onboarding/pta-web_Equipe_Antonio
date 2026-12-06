import { useQuery } from "@tanstack/react-query";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { documentTriageListQueryOptions } from "./document-triage-queries";
import { useReportFailure } from "./use-report-failure";

/** One page of earlier triages, as the server scopes them to the session. */
export function useTriageList(source: DocumentTriageSource, page: number) {
  const query = useQuery(documentTriageListQueryOptions(source, page));
  useReportFailure("list", query.error);
  return query;
}
