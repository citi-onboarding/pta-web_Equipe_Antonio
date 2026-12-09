import { useQuery } from "@tanstack/react-query";

import type { DocumentTriageSource } from "../api/document-triage-source";
import type { ForwardBox, ForwardReaderRole } from "../types/document-forward";
import { forwardListQueryOptions } from "./document-triage-queries";
import { useReportFailure } from "./use-report-failure";

/** One page of what was forwarded, as the server scopes it to the session. */
export function useForwardList(
  source: DocumentTriageSource,
  box: ForwardBox,
  page: number,
  readerRole: ForwardReaderRole,
) {
  const query = useQuery(
    forwardListQueryOptions(source, box, page, readerRole),
  );
  useReportFailure("forward-list", query.error);
  return query;
}
