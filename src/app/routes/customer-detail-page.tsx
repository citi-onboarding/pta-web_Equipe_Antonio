import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { ApiError } from "@/shared/lib/api/errors";
import { CreditLimitBox } from "@/features/customer-lookup/components/credit-limit-box";
import {
  CustomerErrorState,
  CustomerLoadingState,
  CustomerSampleNotice,
} from "@/features/customer-lookup/components/customer-search-states";
import { CustomerRecordHeader } from "@/features/customer-lookup/components/customer-record-header";
import { CustomerTitles } from "@/features/customer-lookup/components/customer-titles";
import { FormerSellerNotice } from "@/features/customer-lookup/components/former-seller-notice";
import { NewOrderBlock } from "@/features/customer-lookup/components/new-order-block";
import { OrderBlockBanner } from "@/features/customer-lookup/components/order-block-banner";
import { OverdueReceivables } from "@/features/customer-lookup/components/overdue-receivables";
import { customerRecordQueryOptions } from "@/features/customer-lookup/queries/customer-lookup-queries";
import { PageHeading } from "@/shared/ui/page-heading";
import { draftNotSentNotice } from "@/features/orders/lib/draft-not-sent-notice";
import { isCustomerNotEligible } from "@/features/orders/lib/order-problems";
import { orderQueryKey } from "@/features/orders/queries/order-queries";

import {
  customerListReturnFromState,
  customerSearchFromState,
  customerSearchState,
} from "../customer-search-memory";
import { useCustomerLookupSource } from "../customer-lookup-source";
import { useOrdersSource } from "../orders-source";
import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";

function recordErrorMessage(error: Error): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 403) return "Você não tem acesso a este cliente.";
  // 400 means the server rejects the code itself, so retrying cannot work.
  if (error.status === 400 || error.status === 404)
    return "Cliente não encontrado.";
  return undefined;
}

export function CustomerDetailPage({
  role,
  userId,
}: {
  role: PortalRole;
  /** The signed-in user: a search written for anyone else is ignored. */
  userId: string;
}) {
  const { code } = useParams<{ code: string }>();
  const { state } = useLocation();
  // The search the record was opened from, so the back link brings it back.
  const listSearch = customerSearchFromState(state, userId);
  const listPosition = customerListReturnFromState(state, userId);
  const source = useCustomerLookupSource(role);
  const orderSource = useOrdersSource();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const creating = useRef(false);
  const createDraft = useMutation({
    mutationFn: ({
      code,
      companyName,
      availableCents,
    }: {
      code: string;
      companyName: string;
      availableCents: number;
    }) => orderSource.createDraft(code, { companyName, availableCents }),
    onSuccess: (order) => {
      cache.setQueryData(orderQueryKey(orderSource, order.id), order);
      void navigate(`/pedidos/${order.id}`);
    },
    onError: (error) => {
      // The record on screen is older than the server's decision: read it
      // again so its reasons appear.
      if (isCustomerNotEligible(error))
        void cache.invalidateQueries({
          queryKey: customerRecordQueryOptions(source, code ?? "").queryKey,
        });
    },
    onSettled: () => {
      creating.current = false;
    },
  });
  const query = useQuery(customerRecordQueryOptions(source, code ?? ""));
  const specificError = query.error
    ? recordErrorMessage(query.error)
    : undefined;
  const record = query.isError ? undefined : query.data;

  return (
    <div className="grid min-w-0 gap-6">
      {source.kind === "example" ? <CustomerSampleNotice /> : null}
      <Link
        to={navigation.customers.path}
        state={customerSearchState(listSearch, userId, listPosition)}
        className="text-azul w-fit font-semibold underline underline-offset-4"
      >
        ← Clientes
      </Link>
      {record ? (
        <>
          <CustomerRecordHeader customer={record} />
          {record.access === "FORMER_SELLER" ? (
            <FormerSellerNotice seller={record.seller} />
          ) : (
            <>
              <OrderBlockBanner customer={record} />
              <CreditLimitBox customer={record} />
              <OverdueReceivables customer={record} />
            </>
          )}
          <CustomerTitles customer={record} />
          {record.access === "FULL" ? (
            <NewOrderBlock
              customer={record}
              canCreate={role === "SELLER"}
              // The record does not say whether the server sends orders (only
              // the order detail does), so real orders keep the notice here.
              notice={
                role === "SELLER" && orderSource.kind === "api"
                  ? draftNotSentNotice
                  : null
              }
              creating={createDraft.isPending}
              createError={
                createDraft.error
                  ? isCustomerNotEligible(createDraft.error)
                    ? "Este cliente não pode receber um pedido agora. Confira o motivo na ficha."
                    : "Não foi possível criar o pedido. Tente novamente."
                  : null
              }
              onCreate={() => {
                if (
                  creating.current ||
                  !record.newOrder.allowed ||
                  role !== "SELLER"
                )
                  return;
                creating.current = true;
                createDraft.mutate({
                  code: record.code,
                  companyName: record.companyName,
                  availableCents: record.availableCents,
                });
              }}
            />
          ) : null}
        </>
      ) : (
        <>
          <PageHeading title="Ficha do cliente" />
          {!query.isError ? (
            <CustomerLoadingState />
          ) : specificError ? (
            <p role="alert">{specificError}</p>
          ) : (
            <CustomerErrorState onRetry={() => void query.refetch()} />
          )}
        </>
      )}
    </div>
  );
}
