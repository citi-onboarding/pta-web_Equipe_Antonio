import {
  onlineManager,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { ApiError } from "@/shared/lib/api/errors";
import { CreditLimitBox } from "@/features/customer-lookup/components/credit-limit-box";
import { CustomerDataFreshness } from "@/features/customer-lookup/components/customer-data-freshness";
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
import { showsAccountStanding } from "@/features/customer-lookup/lib/customer-record-access";
import { recordRecentCustomer } from "@/features/customer-lookup/lib/recent-customers-history";
import { useRefreshCustomer } from "@/features/customer-lookup/queries/use-refresh-customer";
import { formatCivilDayMonth } from "@/shared/lib/civil-date";
import { useRecifeDate } from "@/shared/lib/use-recife-date";
import { BackLink } from "@/shared/ui/back-link";
import { Eyebrow, PageHeading } from "@/shared/ui/page-heading";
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

// Offline, no request is sent; the seller sees the generic create error (D2).
const draftCreationOffline = new Error("Draft creation was requested offline.");

function draftCreationErrorMessage(error: Error | null): string | null {
  if (!error) return null;
  if (isCustomerNotEligible(error))
    return "Este cliente não pode receber um pedido agora. Confira o motivo na ficha.";
  return "Não foi possível criar o pedido. Tente novamente.";
}

function recordErrorMessage(
  error: Error,
  role: PortalRole,
): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 403) return "Você não tem acesso a este cliente.";
  // A seller gets 404 for a missing code and for another seller's customer
  // (RN-08), so the copy is true for both and never says which codes exist.
  // Managers and finance see every portfolio: their 404 is a missing code.
  if (error.status === 404)
    return role === "SELLER"
      ? "Cliente não encontrado na sua carteira."
      : "Cliente não encontrado.";
  // 400 means the server rejects the code itself, so retrying cannot work.
  if (error.status === 400) return "Cliente não encontrado.";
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
  const today = useRecifeDate();
  // The search the record was opened from, so the back link brings it back.
  const listSearch = customerSearchFromState(state, userId);
  const listPosition = customerListReturnFromState(state, userId);
  const source = useCustomerLookupSource(role);
  const orderSource = useOrdersSource();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const creating = useRef(false);
  const createDraft = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: ({
      code,
      companyName,
      availableCents,
      offline,
    }: {
      code: string;
      companyName: string;
      availableCents: number;
      offline: boolean;
    }) => {
      if (offline) throw draftCreationOffline;
      return orderSource.createDraft(code, { companyName, availableCents });
    },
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
  const refreshing = useRefreshCustomer(source, code ?? "");
  const specificError = query.error
    ? recordErrorMessage(query.error, role)
    : undefined;
  const record = query.isError ? undefined : query.data;
  // Opening a record puts the customer first under "Recentes".
  useEffect(() => {
    if (record) recordRecentCustomer(cache, userId, record);
  }, [cache, record, userId]);

  return (
    <div className="grid min-w-0 gap-6">
      <Eyebrow>
        {`Cadastro · situação em ${formatCivilDayMonth(record?.asOf ?? today)}`}
      </Eyebrow>
      {source.kind === "example" ? <CustomerSampleNotice /> : null}
      <div className="grid min-w-0 gap-4">
        <BackLink
          to={navigation.customers.path}
          state={customerSearchState(listSearch, userId, listPosition)}
        >
          Clientes
        </BackLink>
        {record ? (
          <>
            <CustomerRecordHeader
              customer={record}
              freshness={
                <CustomerDataFreshness
                  dataAsOf={record.dataAsOf}
                  outcome={refreshing.outcome}
                  onRefresh={
                    showsAccountStanding(record)
                      ? refreshing.refresh
                      : undefined
                  }
                  action={
                    <Link
                      to={`${navigation.customers.path}/${encodeURIComponent(record.code)}/historico`}
                      state={{ from: "customer" }}
                      className="ui-interactive font-display border-line-forte text-ink hover:border-azul hover:bg-azul-bg hover:text-azul inline-flex min-h-9 items-center rounded-md border px-3 py-2 text-sm font-bold"
                    >
                      Ver histórico do cliente
                    </Link>
                  }
                />
              }
            />
            {!showsAccountStanding(record) ? (
              <>
                <FormerSellerNotice seller={record.seller} />
                <CustomerTitles customer={record} />
              </>
            ) : (
              <>
                <OrderBlockBanner customer={record} />
                <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
                  <CreditLimitBox customer={record} />
                  <OverdueReceivables customer={record} />
                </div>
                <CustomerTitles customer={record} />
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
                  createError={draftCreationErrorMessage(createDraft.error)}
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
                      offline:
                        orderSource.kind === "api" && !onlineManager.isOnline(),
                    });
                  }}
                />
              </>
            )}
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
    </div>
  );
}
