import { describe, expect, it } from "vitest";

import { getExampleContracts } from "../lib/example-contracts";
import { contractListSchema } from "../types/contracts";

const DAY_MS = 86_400_000;

function dayNumber(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / DAY_MS;
}

/**
 * RN-11 / US-021 as the server applies it (pta-back `contracts.service.ts`),
 * used here only as a test oracle for the sample data.
 */
function expectedSituation(
  asOf: string,
  endsOn: string,
  deadline: string,
  autoRenewal: boolean,
) {
  if (asOf > endsOn) return autoRenewal ? "renewed_automatically" : "expired";
  if (deadline < asOf) return "notice_overdue";
  if (dayNumber(deadline) - dayNumber(asOf) <= 30) return "notify_by";
  return "on_track";
}

// Names, places and contract numbers from the DistriLux material
// (`materiais-pta/CONTEXTO-FONTES.md` §5) that samples must never reuse.
const realWords = [
  "Escada",
  "São Francisco",
  "Suape",
  "Vicência",
  "Maracatu",
  "Salgueiro",
  "Arcoverde",
  "Cariri",
  "Palmares",
  "Belo Jardim",
  "Apipucos",
  "Timbaúba",
  "Ipojuca",
  "Surubim",
  "Sobral",
];

// Recife instants: noon, the last minute of a day, the first minute of the
// next one, and New Year's Eve.
const instants = [
  ["noon on 2026-12-04", Date.UTC(2026, 11, 4, 15, 0), "2026-12-04"],
  ["23:59 on 2026-12-04", Date.UTC(2026, 11, 5, 2, 59), "2026-12-04"],
  ["00:00 on 2026-12-05", Date.UTC(2026, 11, 5, 3, 0), "2026-12-05"],
  ["23:00 on 2026-12-31", Date.UTC(2027, 0, 1, 2, 0), "2026-12-31"],
] as const;

describe("example contracts", () => {
  it.each(instants)(
    "answers %s in the API's validated shape, dated today in Recife",
    async (_label, now, today) => {
      const list = await getExampleContracts(now);

      expect(contractListSchema.parse(list)).toEqual(list);
      expect(list.asOf).toBe(today);
    },
  );

  it.each(instants)(
    "has one contract per situation and an amendment at %s",
    async (_label, now) => {
      const { contracts } = await getExampleContracts(now);

      expect(contracts.map((contract) => contract.situation).sort()).toEqual([
        "expired",
        "notice_overdue",
        "notify_by",
        "on_track",
        "renewed_automatically",
      ]);
      expect(contracts.some((contract) => contract.hasAmendment)).toBe(true);
      expect(contracts.some((contract) => !contract.hasAmendment)).toBe(true);
    },
  );

  it.each(instants)(
    "keeps every situation true to RN-11 on asOf at %s",
    async (_label, now) => {
      const { asOf, contracts } = await getExampleContracts(now);

      for (const contract of contracts) {
        expect(contract.noticeDeadline < contract.endsOn).toBe(true);
        expect(contract.situation).toBe(
          expectedSituation(
            asOf,
            contract.endsOn,
            contract.noticeDeadline,
            contract.number === "EX-2025-018",
          ),
        );
      }
    },
  );

  it.each(instants)(
    "is ordered like the server at %s: notice deadline, then number",
    async (_label, now) => {
      const { contracts } = await getExampleContracts(now);
      const sorted = [...contracts].sort(
        (a, b) =>
          a.noticeDeadline.localeCompare(b.noticeDeadline) ||
          a.number.localeCompare(b.number),
      );

      expect(contracts.map((contract) => contract.number)).toEqual(
        sorted.map((contract) => contract.number),
      );
    },
  );

  it("uses invented names and numbers only", async () => {
    const { contracts } = await getExampleContracts(
      Date.UTC(2026, 11, 4, 15, 0),
    );

    for (const contract of contracts) {
      expect(contract.number).toMatch(/^EX-/);
      expect(contract.customer.code).toMatch(/^EX-/);
      for (const word of realWords) {
        expect(contract.customer.companyName).not.toContain(word);
      }
    }
    expect(new Set(contracts.map((contract) => contract.number)).size).toBe(
      contracts.length,
    );
  });
});
