import { describe, expect, it } from "vitest";

import {
  isSyncOverdue,
  overdueAt,
  overdueLimit,
  syncDelayTolerance,
} from "../lib/sync-overdue";

const minute = 60_000;
const lastSucceededAt = Date.parse("2026-11-24T13:02:00-03:00");

describe("overdue ERP synchronization", () => {
  it("allows fifteen minutes beyond the scheduler interval", () => {
    expect(syncDelayTolerance).toBe(15 * minute);
    expect(overdueLimit(60)).toBe(75 * minute);
    expect(overdueLimit(30)).toBe(45 * minute);
    expect(overdueLimit(360)).toBe(375 * minute);
  });

  it("becomes overdue one millisecond after the limit", () => {
    expect(overdueAt(lastSucceededAt, 60)).toBe(
      Date.parse("2026-11-24T14:17:00.001-03:00"),
    );
  });

  it("needs an answer obtained after the limit to report a late round", () => {
    const limit = lastSucceededAt + overdueLimit(60);

    expect(isSyncOverdue(lastSucceededAt, limit, 60)).toBe(false);
    expect(isSyncOverdue(lastSucceededAt, limit + 1, 60)).toBe(true);
    expect(isSyncOverdue(null, limit + 1, 60)).toBe(false);
  });
});
