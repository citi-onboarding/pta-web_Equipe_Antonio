import { addDays, todayInRecife } from "@/shared/lib/civil-date";

import { customerRecordSchema } from "../types/customer-lookup";
import type {
  CustomerRecord,
  CustomerStatus,
  NewOrderReason,
} from "../types/customer-lookup";

export const EXAMPLE_SELLER = "Marina Teixeira";

type ExampleIdentity = {
  code: string;
  companyName: string;
  seller?: string;
  status?: CustomerStatus;
  overdue?: boolean;
  negativeAvailable?: boolean;
  formerSeller?: string;
};

const identities: ExampleIdentity[] = [
  { code: "EX-C-9001", companyName: "Obras Pitanga Ltda", overdue: true },
  { code: "EX-C-9002", companyName: "Cabos Jatobá Ltda", status: "BLOQUEADO" },
  { code: "EX-C-9003", companyName: "Ferragens Tiziu Ltda", status: "INATIVO" },
  {
    code: "EX-C-9004",
    companyName: "Instalações Murici Ltda",
    status: "BLOQUEADO",
    overdue: true,
  },
  { code: "EX-C-9005", companyName: "Oficina Cambará Ltda" },
  {
    code: "EX-C-9006",
    companyName: "Materiais Sapucaia Ltda",
    negativeAvailable: true,
  },
  { code: "EX-C-9007", companyName: "Elétrica Zimbro Ltda" },
  {
    code: "EX-C-9008",
    companyName:
      "Soluções Uirapuru para Instalações Industriais e Redes de Iluminação de Grande Extensão Ltda",
    overdue: true,
  },
  {
    code: "EX-C-9009",
    companyName: "Comercial Vagalume Ltda",
    seller: "Nilo Serafim",
    formerSeller: EXAMPLE_SELLER,
  },
  {
    code: "EX-C-9999",
    companyName: "Comércio Bacurau Ltda",
    seller: "Nilo Serafim",
  },
  ...Array.from({ length: 21 }, (_, index) => ({
    code: `EX-C-${9100 + index}`,
    companyName: `Ateliê Quila ${String(index + 1).padStart(2, "0")} Ltda`,
  })),
];

export function getExampleCustomers(now: number): CustomerRecord[] {
  const today = todayInRecife(now);
  return identities.map((identity, index) => {
    const status = identity.status ?? "ATIVO";
    const reasons: NewOrderReason[] = [];
    if (identity.overdue) reasons.push("OVERDUE_RECEIVABLES");
    if (status === "BLOQUEADO") reasons.push("CUSTOMER_BLOCKED");
    if (status === "INATIVO") reasons.push("CUSTOMER_INACTIVE");

    return customerRecordSchema.parse({
      code: identity.code,
      companyName: identity.companyName,
      cnpj: String(99_000_000_000_001 + index),
      city: "Recife",
      state: "PE",
      segment: "Construção",
      access: "FULL",
      seller: identity.seller ?? EXAMPLE_SELLER,
      status,
      titles: identity.overdue
        ? [
            {
              number: 900_001 + index,
              amountCents: 600_000,
              issuedOn: addDays(today, -42),
              dueOn: addDays(today, -12),
              paidOn: null,
            },
          ]
        : identity.formerSeller
          ? [
              {
                number: 900_009,
                amountCents: 800_000,
                issuedOn: "2026-11-17",
                dueOn: "2026-12-17",
                paidOn: "2026-11-27",
              },
              {
                number: 900_010,
                amountCents: 300_000,
                issuedOn: "2026-11-21",
                dueOn: "2026-12-21",
                paidOn: null,
              },
            ]
          : [],
      creditLimitCents: 5_000_000,
      openCents: identity.negativeAvailable ? 5_050_000 : 1_800_000,
      overdueCents: identity.overdue ? 600_000 : 0,
      availableCents: identity.negativeAvailable
        ? -50_000
        : identity.overdue
          ? 2_600_000
          : 3_200_000,
      overdueReceivables: identity.overdue
        ? [
            {
              number: 900_001 + index,
              amountCents: 600_000,
              dueOn: addDays(today, -12),
              daysOverdue: 12,
            },
          ]
        : [],
      newOrder: { allowed: reasons.length === 0, reasons },
      asOf: today,
    });
  });
}

export function isFormerSellerExample(code: string, seller: string): boolean {
  return identities.some(
    (identity) => identity.code === code && identity.formerSeller === seller,
  );
}
