import { addDays, todayInRecife } from "@/shared/lib/civil-date";

import { customerRecordSchema } from "../types/customer-lookup";
import type { CustomerRecord, CustomerStatus } from "../types/customer-lookup";

export const EXAMPLE_SELLER = "Marina Teixeira";

type ExampleIdentity = {
  code: string;
  companyName: string;
  seller?: string;
  status?: CustomerStatus;
  overdue?: boolean;
  negativeAvailable?: boolean;
};

const identities: ExampleIdentity[] = [
  { code: "C9001", companyName: "Obras Pitanga Ltda", overdue: true },
  { code: "C9002", companyName: "Cabos Jatobá Ltda", status: "BLOQUEADO" },
  { code: "C9003", companyName: "Ferragens Tiziu Ltda", status: "INATIVO" },
  {
    code: "C9004",
    companyName: "Instalações Murici Ltda",
    status: "BLOQUEADO",
    overdue: true,
  },
  { code: "C9005", companyName: "Oficina Cambará Ltda" },
  {
    code: "C9006",
    companyName: "Materiais Sapucaia Ltda",
    negativeAvailable: true,
  },
  { code: "C9007", companyName: "Elétrica Zimbro Ltda" },
  {
    code: "C9008",
    companyName:
      "Soluções Uirapuru para Instalações Industriais e Redes de Iluminação de Grande Extensão Ltda",
    overdue: true,
  },
  {
    code: "C9999",
    companyName: "Comércio Bacurau Ltda",
    seller: "Nilo Serafim",
  },
  ...Array.from({ length: 21 }, (_, index) => ({
    code: `C${9100 + index}`,
    companyName: `Ateliê Quila ${String(index + 1).padStart(2, "0")} Ltda`,
  })),
];

export function getExampleCustomers(now: number): CustomerRecord[] {
  const today = todayInRecife(now);
  return identities.map((identity, index) => {
    const status = identity.status ?? "ATIVO";
    const reasons: CustomerRecord["newOrder"]["reasons"] = [];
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
      seller: identity.seller ?? EXAMPLE_SELLER,
      status,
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
