import type { CustomerSummary } from "../types/customer-lookup";
import { normalizeSearch } from "./normalize-search";

export function matchesCustomerSearch(
  customer: CustomerSummary,
  text: string,
): boolean {
  const normalized = normalizeSearch(text);
  const digits = text.replace(/\D/g, "");
  const numeric = /^[\d./\-\s]+$/.test(text) && digits.length > 0;
  return (
    normalizeSearch(customer.companyName).includes(normalized) ||
    normalizeSearch(customer.code).includes(normalized) ||
    (numeric && customer.cnpj.replace(/\D/g, "").includes(digits))
  );
}
