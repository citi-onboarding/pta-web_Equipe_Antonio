import { describe, expect, it } from "vitest";

import { lastRejectionNote } from "../lib/order-rejection";
import type { OrderStatusChange } from "../types/order";

function entry(
  fromStatus: OrderStatusChange["fromStatus"],
  toStatus: OrderStatusChange["toStatus"],
  note: string | null = null,
): OrderStatusChange {
  return {
    fromStatus,
    toStatus,
    changedBy: { name: null, role: "FINANCE" },
    changedAt: "2026-12-06T12:00:00.000Z",
    note,
  };
}

const reject = (note: string | null) =>
  entry("AWAITING_FINANCE", "REJECTED", note);

describe("last rejection note", () => {
  it("returns the trimmed note of a rejected order", () => {
    const order = {
      status: "REJECTED" as const,
      history: [
        entry("CREDIT_BLOCKED", "AWAITING_FINANCE", "justification"),
        reject("  Cliente com título vencido há 40 dias  "),
      ],
    };
    expect(lastRejectionNote(order)).toBe(
      "Cliente com título vencido há 40 dias",
    );
  });

  it("returns nothing when the rejection has no note", () => {
    expect(
      lastRejectionNote({ status: "REJECTED", history: [reject(null)] }),
    ).toBeUndefined();
  });

  it("returns nothing when the order is no longer rejected", () => {
    expect(
      lastRejectionNote({
        status: "DRAFT",
        history: [reject("old reason"), entry("REJECTED", "DRAFT")],
      }),
    ).toBeUndefined();
  });

  it("returns nothing when the rejection is not the last entry", () => {
    expect(
      lastRejectionNote({
        status: "REJECTED",
        history: [reject("old reason"), entry("DRAFT", "REJECTED")],
      }),
    ).toBeUndefined();
  });

  it("returns nothing for an empty history", () => {
    expect(
      lastRejectionNote({ status: "REJECTED", history: [] }),
    ).toBeUndefined();
  });
});
