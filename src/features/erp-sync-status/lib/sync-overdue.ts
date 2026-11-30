const minute = 60_000;

/**
 * Margin after the scheduler interval before the next round counts as late.
 * A round takes up to 4.5 minutes, and the cron trigger and the Railway API can
 * start it a few minutes late.
 */
export const syncDelayTolerance = 15 * minute;

/** How old the last success may be before the round after it is late. */
export function overdueLimit(syncIntervalMinutes: number): number {
  return syncIntervalMinutes * minute + syncDelayTolerance;
}

/** The first instant at which the last success is older than the limit. */
export function overdueAt(
  lastSucceededAt: number,
  syncIntervalMinutes: number,
): number {
  return lastSucceededAt + overdueLimit(syncIntervalMinutes) + 1;
}

/**
 * A round is late only if the API answered after the limit had passed. An
 * answer from before the limit, such as one cached while the tab was hidden,
 * may predate a round that has since completed.
 */
export function isSyncOverdue(
  lastSucceededAt: number | null,
  checkedAt: number,
  syncIntervalMinutes: number,
): boolean {
  return (
    lastSucceededAt !== null &&
    checkedAt >= overdueAt(lastSucceededAt, syncIntervalMinutes)
  );
}
