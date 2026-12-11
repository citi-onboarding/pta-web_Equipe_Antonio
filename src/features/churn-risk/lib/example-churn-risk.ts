import type { QueryClient } from "@tanstack/react-query";

import { addDays, todayInRecife } from "@/shared/lib/civil-date";

import type { ChurnRiskSource } from "../api/churn-risk-source";
import type { ChurnRiskCustomer } from "../types/churn-risk";

type ExampleRiskSeed = Omit<
  ChurnRiskCustomer,
  "lastPurchaseOn" | "mainReason" | "contactedAt"
> & {
  daysWithoutPurchase: number;
};

// Synthetic customers matching the codes in customer-lookup/api/example-customers.ts
// so "Ver ficha" opens a valid synthetic record without exposing real data.
const sellerPortfolio: readonly ExampleRiskSeed[] = [
  {
    customerCode: "EX-C-9001",
    companyName: "Obras Pitanga Ltda",
    seller: "Marina Teixeira",
    segment: "Construção",
    band: "high",
    daysWithoutPurchase: 75,
    revenue12mCents: 24_500_000,
  },
  {
    customerCode: "EX-C-9005",
    companyName: "Oficina Cambará Ltda",
    seller: "Marina Teixeira",
    segment: "Instaladora",
    band: "high",
    daysWithoutPurchase: 64,
    revenue12mCents: 13_250_000,
  },
  {
    customerCode: "EX-C-9007",
    companyName: "Elétrica Zimbro Ltda",
    seller: "Marina Teixeira",
    segment: "Revenda",
    band: "medium",
    daysWithoutPurchase: 42,
    revenue12mCents: 8_700_000,
  },
];

const otherSellers = [
  "Nilo Serafim",
  "Lúcia Bezerra",
  "Sérgio Tavares",
  "Célia Andrade",
] as const;

const otherSegments = ["Revenda", "Construção", "Instaladora"] as const;

const otherCustomers: readonly ExampleRiskSeed[] = [
  {
    customerCode: "EX-C-9009",
    companyName: "Comercial Vagalume Ltda",
    seller: otherSellers[0],
    segment: "Construção",
    band: "high",
    daysWithoutPurchase: 71,
    revenue12mCents: 18_400_000,
  },
  {
    customerCode: "EX-C-9999",
    companyName: "Comércio Bacurau Ltda",
    seller: otherSellers[0],
    segment: "Revenda",
    band: "high",
    daysWithoutPurchase: 68,
    revenue12mCents: 15_900_000,
  },
  {
    customerCode: "EX-C-9010",
    companyName: "Redes Guapuruvu Ltda",
    seller: otherSellers[1],
    segment: "Instaladora",
    band: "high",
    daysWithoutPurchase: 66,
    revenue12mCents: 12_100_000,
  },
  ...Array.from({ length: 17 }, (_, index): ExampleRiskSeed => {
    const isHigh = index < 4;
    return {
      customerCode: `EX-C-${9100 + index}`,
      companyName: `Ateliê Quila ${String(index + 1).padStart(2, "0")} Ltda`,
      seller: otherSellers[(index + 1) % otherSellers.length],
      segment: otherSegments[index % otherSegments.length],
      band: isHigh ? "high" : "medium",
      daysWithoutPurchase: isHigh ? 62 + index : 35 + (index - 4),
      revenue12mCents: isHigh
        ? 11_000_000 - index * 900_000
        : 6_800_000 - (index - 4) * 250_000,
    };
  }),
];

function marksKey(role: "MANAGER" | "SELLER", userId: string) {
  return ["churn-risk", "example", "marks", role, userId] as const;
}

/**
 * Fictional examples with dates derived relative to Recife's current day.
 * When a `QueryClient` is provided, contact marks live in the tab cache and
 * clear automatically on sign-out.
 */
export function createExampleChurnRiskSource(
  role: "MANAGER" | "SELLER",
  userId: string,
  now: () => number = Date.now,
  cache?: QueryClient,
): ChurnRiskSource {
  if (!userId.trim()) throw new Error("Example source requires a user.");

  const fallbackMarks = new Map<string, string>();
  const key = marksKey(role, userId);
  if (cache) {
    cache.setQueryDefaults(["churn-risk", "example", "marks"], {
      gcTime: Infinity,
    });
  }

  const readMarks = (): Record<string, string> => {
    if (cache) {
      return cache.getQueryData<Record<string, string>>(key) ?? {};
    }
    return Object.fromEntries(fallbackMarks);
  };

  const writeMark = (code: string, contactedAt: string) => {
    if (cache) {
      const current = readMarks();
      cache.setQueryData<Record<string, string>>(key, {
        ...current,
        [code]: contactedAt,
      });
    } else {
      fallbackMarks.set(code, contactedAt);
    }
  };

  const forgetMark = (code: string) => {
    if (cache) {
      const rest = { ...readMarks() };
      delete rest[code];
      cache.setQueryData<Record<string, string>>(key, rest);
    } else {
      fallbackMarks.delete(code);
    }
  };

  const seeds: readonly ExampleRiskSeed[] =
    role === "SELLER"
      ? sellerPortfolio
      : [
          ...sellerPortfolio.filter((customer) => customer.band === "high"),
          ...otherCustomers.filter((customer) => customer.band === "high"),
          ...sellerPortfolio.filter((customer) => customer.band === "medium"),
          ...otherCustomers.filter((customer) => customer.band === "medium"),
        ];

  return {
    kind: "example",
    getList: async () => {
      const today = todayInRecife(now());
      const marks = readMarks();
      return {
        asOf: today,
        source: "days_rule",
        scoredOn: today,
        counts: {
          high: seeds.filter((c) => c.band === "high").length,
          medium: seeds.filter((c) => c.band === "medium").length,
        },
        customers: seeds.map((seed) => ({
          customerCode: seed.customerCode,
          companyName: seed.companyName,
          seller: seed.seller,
          segment: seed.segment,
          band: seed.band,
          mainReason: `Sem comprar há ${seed.daysWithoutPurchase} dias`,
          lastPurchaseOn: addDays(today, -seed.daysWithoutPurchase),
          revenue12mCents: seed.revenue12mCents,
          contactedAt: marks[seed.customerCode] ?? null,
        })),
      };
    },
    markContact: async (code) => {
      if (!seeds.some((c) => c.customerCode === code)) {
        throw new Error("Unknown example customer.");
      }
      const contactedAt = new Date(now()).toISOString();
      writeMark(code, contactedAt);
      return { customerCode: code, contactedAt };
    },
    unmarkContact: async (code) => {
      if (!seeds.some((c) => c.customerCode === code)) {
        throw new Error("Unknown example customer.");
      }
      forgetMark(code);
      return { customerCode: code, contactedAt: null };
    },
  };
}
