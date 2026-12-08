import { todayInRecife } from "@/shared/lib/civil-date";

import type { ChurnRiskSource } from "../api/churn-risk-source";
import type { ChurnRiskCustomer } from "../types/churn-risk";

const juliana: ChurnRiskCustomer[] = [
  {
    customerCode: "EX-001",
    companyName: "Comercial Surubim",
    seller: "Juliana Freitas",
    segment: "Revenda",
    band: "high",
    mainReason: "Sem comprar há 75 dias",
    lastPurchaseOn: "2026-09-24",
    revenue12mCents: 24500000,
    contactedAt: null,
  },
  {
    customerCode: "EX-002",
    companyName: "Materiais Agreste",
    seller: "Juliana Freitas",
    segment: "Revenda",
    band: "high",
    mainReason: "Compras abaixo do ritmo usual",
    lastPurchaseOn: "2026-10-01",
    revenue12mCents: 13250000,
    contactedAt: null,
  },
  {
    customerCode: "EX-003",
    companyName: "Elétrica Recife",
    seller: "Juliana Freitas",
    segment: "Instaladora",
    band: "medium",
    mainReason: "Sem comprar há 42 dias",
    lastPurchaseOn: "2026-10-27",
    revenue12mCents: 8700000,
    contactedAt: null,
  },
];

const others: ChurnRiskCustomer[] = Array.from({ length: 20 }, (_, index) => ({
  customerCode: `EX-${String(index + 4).padStart(3, "0")}`,
  companyName: `Cliente de demonstração ${index + 4}`,
  seller: [
    "Patrícia Lins",
    "Carla Menezes",
    "Rodrigo Albuquerque",
    "Marcos Viana",
  ][index % 4],
  segment: "Revenda",
  band: index < 7 ? "high" : "medium",
  mainReason: index < 7 ? "Sem comprar há 65 dias" : "Sem comprar há 35 dias",
  lastPurchaseOn: index < 7 ? "2026-10-04" : "2026-11-03",
  revenue12mCents: 5000000 + index * 100000,
  contactedAt: null,
}));

/** Fixed fictional examples; marks last only while this source instance lives. */
export function createExampleChurnRiskSource(
  role: "MANAGER" | "SELLER",
  userId: string,
  now: () => number = Date.now,
): ChurnRiskSource {
  if (!userId.trim()) throw new Error("Example source requires a user.");
  const marks = new Map<string, string>();
  const customers =
    role === "SELLER"
      ? juliana
      : [
          ...juliana.filter((customer) => customer.band === "high"),
          ...others.filter((customer) => customer.band === "high"),
          ...juliana.filter((customer) => customer.band === "medium"),
          ...others.filter((customer) => customer.band === "medium"),
        ];
  return {
    kind: "example",
    getList: async () => ({
      asOf: todayInRecife(now()),
      source: "days_rule",
      scoredOn: todayInRecife(now()),
      counts: {
        high: customers.filter((c) => c.band === "high").length,
        medium: customers.filter((c) => c.band === "medium").length,
      },
      customers: customers.map((c) => ({
        ...c,
        contactedAt: marks.get(c.customerCode) ?? null,
      })),
    }),
    markContact: async (code) => {
      if (!customers.some((c) => c.customerCode === code))
        throw new Error("Unknown example customer.");
      const contactedAt = new Date(now()).toISOString();
      marks.set(code, contactedAt);
      return { customerCode: code, contactedAt };
    },
  };
}
