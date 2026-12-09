import { useQuery } from "@tanstack/react-query";

import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { SellerOverdueList } from "@/features/sales-dashboard/components/seller-overdue-list";
import { overdueSummary } from "@/features/sales-dashboard/lib/overdue-summary";
import { overdueCustomersQueryOptions } from "@/features/sales-dashboard/queries/sales-dashboard-queries";
import { formatCivilDayMonth } from "@/shared/lib/civil-date";
import { useRecifeDate } from "@/shared/lib/use-recife-date";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";
import { useSalesDashboardSource } from "../sales-dashboard-source";

/** The seller's own overdue customers; the API limits the portfolio (RN-08). */
export function OverdueCustomersPage() {
  const source = useSalesDashboardSource();
  const overdue = useQuery(overdueCustomersQueryOptions(source, "own"));
  const today = useRecifeDate();
  // A failed request may still hold the list of an earlier one.
  const list = overdue.isError ? undefined : overdue.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        eyebrow={`Cobrança · situação em ${formatCivilDayMonth(list?.asOf ?? today)}`}
        title={navigation.overdueCustomers.label}
        subtitle={list ? overdueSummary(list) : undefined}
      />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <QueryResult query={overdue}>
        {(data) => <SellerOverdueList overdue={data} />}
      </QueryResult>
    </div>
  );
}
