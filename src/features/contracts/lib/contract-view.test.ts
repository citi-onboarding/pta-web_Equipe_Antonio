import { describe, expect, it } from "vitest";

import type { Contract } from "../types/contracts";
import { filterContracts, relativeDays, sortContracts } from "./contract-view";

function contract(overrides: Partial<Contract> & Pick<Contract, "number">) {
  return {
    customer: { code: "C-1", companyName: "Construtora Aurora" },
    endsOn: "2027-03-31",
    noticeDeadline: "2027-03-01",
    situation: "on_track",
    hasAmendment: false,
    ...overrides,
  } satisfies Contract;
}

describe("filterContracts", () => {
  const list = [
    contract({ number: "CT-1" }),
    contract({
      number: "CT-2",
      customer: { code: "X-9", companyName: "Zênite Ltda" },
      situation: "expired",
    }),
  ];

  it("ignores accents and case in customer, code and number", () => {
    const find = (query: string) =>
      filterContracts(list, { query, situation: "all" }).map((c) => c.number);
    expect(find("ZENITE")).toEqual(["CT-2"]);
    expect(find("x-9")).toEqual(["CT-2"]);
    expect(find("ct-1")).toEqual(["CT-1"]);
    expect(find("  ")).toEqual(["CT-1", "CT-2"]);
  });

  it("combines the term with the situation", () => {
    expect(
      filterContracts(list, { query: "", situation: "expired" }),
    ).toHaveLength(1);
    expect(
      filterContracts(list, { query: "aurora", situation: "expired" }),
    ).toHaveLength(0);
  });
});

describe("sortContracts", () => {
  const list = [
    contract({ number: "B", endsOn: "2027-05-01" }),
    contract({
      number: "A",
      endsOn: "2027-01-01",
      customer: { code: "c", companyName: "Álamo" },
    }),
  ];

  it("keeps the server order for notice", () => {
    expect(sortContracts(list, "notice").map((c) => c.number)).toEqual([
      "B",
      "A",
    ]);
  });

  it("sorts by end of validity, without mutating", () => {
    expect(sortContracts(list, "ends").map((c) => c.number)).toEqual([
      "A",
      "B",
    ]);
    expect(list[0]?.number).toBe("B");
  });
});

describe("relativeDays", () => {
  it("words the distance from the reference date", () => {
    expect(relativeDays("2026-12-10", "2026-12-10")).toBe("hoje");
    expect(relativeDays("2026-12-10", "2026-12-11")).toBe("amanhã");
    expect(relativeDays("2026-12-10", "2026-12-09")).toBe("ontem");
    expect(relativeDays("2026-12-10", "2026-12-20")).toBe("em 10 dias");
    expect(relativeDays("2026-12-10", "2026-11-30")).toBe("há 10 dias");
  });
});
