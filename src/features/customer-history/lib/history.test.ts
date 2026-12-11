import { describe, expect, it } from "vitest";

import { buildHistory } from "./history";

const title = (
  number: number,
  issuedOn: string,
  dueOn: string,
  paidOn: string | null,
  amountCents = 100_000,
) => ({ number, issuedOn, dueOn, paidOn, amountCents });

describe("buildHistory", () => {
  const history = buildHistory(
    [
      title(1, "2026-06-01", "2026-07-01", "2026-07-01"),
      title(2, "2026-07-01", "2026-08-01", "2026-08-10"),
      title(3, "2026-08-01", "2026-09-01", "2026-09-01"),
      title(4, "2026-09-01", "2026-09-19", null),
      title(5, "2026-12-01", "2027-01-10", null),
    ],
    "2026-12-07",
  );

  it("reads rhythm, overdue and open titles from the titles", () => {
    expect(history.purchases).toHaveLength(5);
    expect(history.daysSincePurchase).toBe(6);
    expect(history.overdueCount).toBe(1);
    expect(history.oldestOverdueDays).toBe(79);
    expect(history.openTitles.map(({ number }) => number)).toEqual([4, 5]);
    expect(history.paidRecent).toEqual({ total: 3, late: 1 });
  });

  it("has no purchase facts without titles", () => {
    const empty = buildHistory([], "2026-12-07");
    expect(empty.daysSincePurchase).toBeNull();
    expect(empty.usualIntervalDays).toBeNull();
    expect(empty.openTitles).toEqual([]);
  });
});
