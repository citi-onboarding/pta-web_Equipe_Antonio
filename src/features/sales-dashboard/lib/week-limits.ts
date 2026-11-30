import type { CivilDate } from "@/shared/lib/civil-date";

/**
 * Earliest week the API covers: ERP receivables start on 2026-10-01, and the
 * first week with a covered previous week starts on 2026-10-12. Mirrors
 * EARLIEST_WEEK_START in pta-back `sales-dashboard.service.ts` (S1-16).
 */
export const EARLIEST_WEEK_START: CivilDate = "2026-10-12";
