import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { ApiError } from "@/shared/lib/api/errors";
import { CreditLimitBox } from "@/features/customer-lookup/components/credit-limit-box";
import { CustomerErrorState } from "@/features/customer-lookup/components/customer-search-states";
import { CustomerLoadingState } from "@/features/customer-lookup/components/customer-search-states";
import { CustomerRecordHeader } from "@/features/customer-lookup/components/customer-record-header";
import { NewOrderBlock } from "@/features/customer-lookup/components/new-order-block";
import { OverdueReceivables } from "@/features/customer-lookup/components/overdue-receivables";
import { customerRecordQueryOptions } from "@/features/customer-lookup/queries/customer-lookup-queries";
import type { PortalRole } from "@/app/navigation";

import { useCustomerLookupSource } from "../customer-lookup-source";
import { CustomerSampleNotice } from "@/features/customer-lookup/components/customer-search-states";

function recordErrorMessage(error: Error): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 403) return "Você não tem acesso a este cliente.";
  if (error.status === 404) return "Cliente não encontrado.";
  return undefined;
}

export function CustomerDetailPage({ role }: { role: PortalRole }) {
  const { code } = useParams<{ code: string }>();
  const source = useCustomerLookupSource(role);
  const query = useQuery(customerRecordQueryOptions(source, code ?? ""));
  const specificError = query.error
    ? recordErrorMessage(query.error)
    : undefined;

  return (
    <div className="grid min-w-0 gap-6">
      {source.kind === "example" ? <CustomerSampleNotice /> : null}
      {query.isError ? (
        specificError ? (
          <p role="alert">{specificError}</p>
        ) : (
          <CustomerErrorState onRetry={() => void query.refetch()} />
        )
      ) : query.data ? (
        <>
          <CustomerRecordHeader customer={query.data} />
          <CreditLimitBox customer={query.data} />
          <OverdueReceivables customer={query.data} />
          <NewOrderBlock customer={query.data} />
        </>
      ) : (
        <CustomerLoadingState />
      )}
    </div>
  );
}
