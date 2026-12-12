import type { OverdueCustomer } from "../types/sales-dashboard";

/** The three figures at the top of the seller's overdue page. */
export type OverdueOverview = {
  totalCents: number;
  customerCount: number;
  receivableCount: number;
  /** The customer with the oldest overdue title (the API's first). */
  oldest: OverdueCustomer | undefined;
};

export function overdueOverview(
  customers: readonly OverdueCustomer[],
): OverdueOverview {
  let oldest: OverdueCustomer | undefined;
  for (const customer of customers) {
    if (!oldest || customer.maxDaysOverdue > oldest.maxDaysOverdue)
      oldest = customer;
  }
  return {
    totalCents: customers.reduce((sum, c) => sum + c.overdueCents, 0),
    customerCount: customers.length,
    receivableCount: customers.reduce(
      (sum, c) => sum + c.receivables.length,
      0,
    ),
    oldest,
  };
}

export type OverdueSort = "days" | "amount" | "name";

export const overdueSortLabels = {
  days: "Mais dias em atraso",
  amount: "Maior valor vencido",
  name: "Nome do cliente",
} as const satisfies Record<OverdueSort, string>;

function byName(a: OverdueCustomer, b: OverdueCustomer) {
  return a.companyName.localeCompare(b.companyName, "pt-BR");
}

const comparators = {
  // The API order: longest delay, then largest amount.
  days: (a, b) =>
    b.maxDaysOverdue - a.maxDaysOverdue ||
    b.overdueCents - a.overdueCents ||
    byName(a, b),
  amount: (a, b) =>
    b.overdueCents - a.overdueCents ||
    b.maxDaysOverdue - a.maxDaysOverdue ||
    byName(a, b),
  name: (a, b) => byName(a, b) || a.customerCode.localeCompare(b.customerCode),
} satisfies Record<
  OverdueSort,
  (a: OverdueCustomer, b: OverdueCustomer) => number
>;

export function sortOverdue(
  customers: readonly OverdueCustomer[],
  sort: OverdueSort,
): OverdueCustomer[] {
  return [...customers].sort(comparators[sort]);
}

function normalize(value: string) {
  return value
    .trim()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR");
}

/** Matches the company name or the customer code, ignoring case and accents. */
export function filterOverdue(
  customers: readonly OverdueCustomer[],
  search: string,
): readonly OverdueCustomer[] {
  const term = normalize(search);
  if (term === "") return customers;
  return customers.filter(
    (customer) =>
      normalize(customer.companyName).includes(term) ||
      normalize(customer.customerCode).includes(term),
  );
}

/**
 * Past this many days a delay is shown as serious. A reading aid of the page,
 * not a credit rule: the ERP and finance decide what blocks a customer.
 */
export const SERIOUS_DELAY_DAYS = 30;

export function delayTone(days: number): "warn" | "bad" {
  return days > SERIOUS_DELAY_DAYS ? "bad" : "warn";
}

export function daysLabel(days: number) {
  return days === 1 ? "1 dia" : `${days} dias`;
}

export function receivablesLabel(count: number) {
  return count === 1 ? "1 título" : `${count} títulos`;
}

/** The due date of the customer's oldest overdue title. */
export function oldestDueOn(customer: OverdueCustomer): string | undefined {
  return customer.receivables.reduce<string | undefined>(
    (oldest, receivable) =>
      oldest === undefined || receivable.dueOn < oldest
        ? receivable.dueOn
        : oldest,
    undefined,
  );
}
