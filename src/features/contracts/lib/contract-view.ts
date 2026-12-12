import { daysBetween } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";

import type { Contract, ContractSituation } from "../types/contracts";

export type SituationFilter = "all" | ContractSituation;
export type ContractSort = "notice" | "ends";

/** Lowercase, accent-free text, so that "construcao" finds "Construção". */
function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Contracts matching the typed term (customer, code or number) and situation. */
export function filterContracts(
  contracts: readonly Contract[],
  { query, situation }: { query: string; situation: SituationFilter },
): Contract[] {
  const term = plain(query);
  return contracts.filter(
    (contract) =>
      (situation === "all" || contract.situation === situation) &&
      (term === "" ||
        plain(
          `${contract.customer.companyName} ${contract.customer.code} ${contract.number}`,
        ).includes(term)),
  );
}

/** Sorted copy. "notice" keeps the order the server sent. */
export function sortContracts(
  contracts: readonly Contract[],
  sort: ContractSort,
): Contract[] {
  const copy = [...contracts];
  if (sort === "ends")
    return copy.sort(
      (a, b) =>
        a.endsOn.localeCompare(b.endsOn) || a.number.localeCompare(b.number),
    );
  return copy;
}

/** "hoje", "amanhã", "em 12 dias" or "há 3 dias", from `asOf` to `date`. */
export function relativeDays(asOf: CivilDate, date: CivilDate): string {
  const days = daysBetween(asOf, date);
  if (days === 0) return "hoje";
  if (days === 1) return "amanhã";
  if (days === -1) return "ontem";
  return days > 0 ? `em ${days} dias` : `há ${-days} dias`;
}
