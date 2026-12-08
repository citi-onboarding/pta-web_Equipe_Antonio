import { formatCents } from "@/shared/lib/currency";

import type { OverdueCustomers } from "../types/sales-dashboard";

/** The subtitle of the seller's page: how many customers and how much. */
export function overdueSummary(overdue: OverdueCustomers): string | undefined {
  const count = overdue.customers.length;
  if (count === 0) return undefined;
  const total = formatCents(
    overdue.customers.reduce((sum, customer) => sum + customer.overdueCents, 0),
  );
  const who =
    count === 1
      ? "1 cliente da sua carteira tem"
      : `${count} clientes da sua carteira têm`;
  return `${who} títulos vencidos, somando ${total}. O atraso mais antigo vem primeiro.`;
}
