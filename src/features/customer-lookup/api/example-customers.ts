import { addDays, daysBetween, todayInRecife } from "@/shared/lib/civil-date";

import { customerRecordSchema } from "../types/customer-lookup";
import type {
  CustomerRecord,
  CustomerStatus,
  NewOrderReason,
} from "../types/customer-lookup";

export const EXAMPLE_SELLER = "Marina Teixeira";

/** Searches that find sample customers, whoever is signed in. */
export const EXAMPLE_SEARCHES = ["Pitanga", "Elétrica", "Quila", "Ltda"];

type ExampleIdentity = {
  code: string;
  companyName: string;
  seller?: string;
  status?: CustomerStatus;
  overdue?: boolean;
  negativeAvailable?: boolean;
  formerSeller?: string;
  noTitles?: boolean;
};

type ExampleTitle = CustomerRecord["titles"][number];

const CREDIT_LIMIT_CENTS = 5_000_000;
const DAYS_SINCE_TRANSFER = 18;

/** The Recife day the invented customer moved to its current seller. */
export function exampleTransferOn(now: number): string {
  return addDays(todayInRecife(now), -DAYS_SINCE_TRANSFER);
}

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
  {
    code: "EX-C-9010",
    companyName: "Redes Guapuruvu Ltda",
    noTitles: true,
  },
];

export function getExampleCustomers(now: number): CustomerRecord[] {
  const today = todayInRecife(now);
  return identities.map((identity, index) => {
    const status = identity.status ?? "ATIVO";
    const reasons: NewOrderReason[] = [];
    const titles = exampleTitles(identity, index, today);
    const unpaid = titles.filter((title) => title.paidOn === null);
    const overdue = unpaid.filter((title) => title.dueOn < today);
    const openCents = sumCents(unpaid.filter((title) => title.dueOn >= today));
    const overdueCents = sumCents(overdue);
    if (overdue.length > 0) reasons.push("OVERDUE_RECEIVABLES");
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
      titles,
      creditLimitCents: CREDIT_LIMIT_CENTS,
      openCents,
      overdueCents,
      availableCents: CREDIT_LIMIT_CENTS - openCents - overdueCents,
      overdueReceivables: overdue.map((title) => ({
        number: title.number,
        amountCents: title.amountCents,
        dueOn: title.dueOn,
        daysOverdue: daysBetween(title.dueOn, today),
      })),
      newOrder: { allowed: reasons.length === 0, reasons },
      asOf: today,
      dataAsOf: new Date(now).toISOString(),
    });
  });
}

export function isFormerSellerExample(code: string, seller: string): boolean {
  return identities.some(
    (identity) => identity.code === code && identity.formerSeller === seller,
  );
}

/** Titles newest first, as the API orders them; credit is derived from them. */
function exampleTitles(
  identity: ExampleIdentity,
  index: number,
  today: string,
): ExampleTitle[] {
  if (identity.noTitles) return [];
  if (identity.formerSeller) {
    const transferOn = addDays(today, -DAYS_SINCE_TRANSFER);
    return [
      {
        number: 9_900_010,
        amountCents: 300_000,
        issuedOn: addDays(transferOn, 1),
        dueOn: addDays(today, 13),
        paidOn: null,
      },
      {
        number: 9_900_009,
        amountCents: 800_000,
        issuedOn: addDays(transferOn, -3),
        dueOn: addDays(today, 9),
        paidOn: addDays(transferOn, 7),
      },
    ];
  }
  const openTitle: ExampleTitle = {
    number: 910_001 + index,
    amountCents: identity.negativeAvailable ? 5_050_000 : 1_800_000,
    issuedOn: addDays(today, -5),
    dueOn: addDays(today, 25),
    paidOn: null,
  };
  if (!identity.overdue) return [openTitle];
  return [
    openTitle,
    {
      number: 900_001 + index,
      amountCents: 600_000,
      issuedOn: addDays(today, -42),
      dueOn: addDays(today, -12),
      paidOn: null,
    },
  ];
}

function sumCents(titles: ExampleTitle[]): number {
  return titles.reduce((total, title) => total + title.amountCents, 0);
}
