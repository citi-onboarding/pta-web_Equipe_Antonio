import { useEffect } from "react";

import { reportTriageFailure } from "../lib/report-triage-failure";
import type { TriageOperation } from "../lib/report-triage-failure";

/** Reports the final failure of a read, once: `useQuery` has no `onError`. */
export function useReportFailure(
  operation: TriageOperation,
  error: Error | null,
) {
  useEffect(() => {
    if (error) reportTriageFailure(operation, error);
  }, [operation, error]);
}
