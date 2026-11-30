import { useQuery } from "@tanstack/react-query";

import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { OverdueCustomersTable } from "@/features/sales-dashboard/components/overdue-customers-table";
import { overdueCustomersQueryOptions } from "@/features/sales-dashboard/queries/sales-dashboard-queries";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";
import { useSalesDashboardSource } from "../sales-dashboard-source";

/** The seller's own overdue customers; the API limits the portfolio (RN-08). */
export function OverdueCustomersPage() {
  const source = useSalesDashboardSource();
  const overdue = useQuery(overdueCustomersQueryOptions(source, "own"));

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={navigation.overdueCustomers.label} />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <QueryResult query={overdue}>
        {(list) => <OverdueCustomersTable overdue={list} showSeller={false} />}
      </QueryResult>
    </div>
  );
}
