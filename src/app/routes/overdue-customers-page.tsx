import { useQuery } from "@tanstack/react-query";

import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { OverdueSummaryCards } from "@/features/sales-dashboard/components/overdue-summary-cards";
import { SellerOverdueList } from "@/features/sales-dashboard/components/seller-overdue-list";
import { overdueCustomersQueryOptions } from "@/features/sales-dashboard/queries/sales-dashboard-queries";
import { formatCivilDayMonth } from "@/shared/lib/civil-date";
import { useRecifeDate } from "@/shared/lib/use-recife-date";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";
import { useSalesDashboardSource } from "../sales-dashboard-source";

/**
 * The seller's own overdue customers; the API limits the portfolio (RN-08).
 * One request feeds the summary, the sort, the search and the pages.
 */
export function OverdueCustomersPage() {
  const source = useSalesDashboardSource();
  const overdue = useQuery(overdueCustomersQueryOptions(source, "own"));
  const today = useRecifeDate();
  // A failed request may still hold the list of an earlier one.
  const list = overdue.isError ? undefined : overdue.data;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeading
        eyebrow={`Cobrança · situação em ${formatCivilDayMonth(list?.asOf ?? today)}`}
        title={navigation.overdueCustomers.label}
        subtitle="Clientes da sua carteira com títulos vencidos. Abra a ficha para ver cada título."
      />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <QueryResult
        query={overdue}
        errorMessage="Não foi possível carregar os clientes em atraso."
        retryLabel="Tentar de novo"
      >
        {(data) => (
          <>
            <OverdueSummaryCards customers={data.customers} />
            <SellerOverdueList customers={data.customers} />
          </>
        )}
      </QueryResult>
    </div>
  );
}
