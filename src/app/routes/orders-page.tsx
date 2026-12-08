import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

import { customerSearchQueryOptions } from "@/features/customer-lookup/queries/customer-lookup-queries";
import { OrdersFilters } from "@/features/orders/components/orders-filters";
import { OrdersTable } from "@/features/orders/components/orders-table";
import {
  orderListSearchParams,
  parseOrderListFilters,
  type OrderListFilters,
} from "@/features/orders/lib/order-list-filters";
import { draftNotSentNotice } from "@/features/orders/lib/draft-not-sent-notice";
import { ordersListQueryOptions } from "@/features/orders/queries/order-queries";
import type { OrderSummary } from "@/features/orders/types/order";
import { ApiError } from "@/shared/lib/api/errors";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { Button } from "@/shared/ui/button";
import { PageHeading } from "@/shared/ui/page-heading";
import { SampleNotice } from "@/shared/ui/sample-notice";

import { useCustomerLookupSource } from "../customer-lookup-source";
import { navigation, navigationLabel, type PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";

export function OrdersPage({ role }: { role: PortalRole }) {
  const source = useOrdersSource(role);
  const customerSource = useCustomerLookupSource(role, source.kind);
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const statusRef = useRef<HTMLSelectElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const canFilterSeller = role === "MANAGER" || role === "FINANCE";
  const filters = parseOrderListFilters(params, canFilterSeller);
  const query = useQuery(ordersListQueryOptions(source, filters));
  const list =
    query.isFetchedAfterMount && !query.isError ? query.data : undefined;
  const [sellers, setSellers] = useState<string[]>([]);
  if (canFilterSeller && list) {
    const next = new Set(sellers);
    for (const row of list.orders) next.add(row.seller);
    if (next.size !== sellers.length) {
      setSellers(
        [...next].sort((first, second) => first.localeCompare(second, "pt-BR")),
      );
    }
  }

  const [customerChoice, setCustomerChoice] =
    useState<OrderSummary["customer"]>();
  const [customerSearch, setCustomerSearch] = useState("");
  const settledSearch = useDebouncedValue(customerSearch, 300).trim();
  const searchReady =
    customerSearch.trim() === settledSearch && settledSearch.length >= 2;
  const search = useQuery(
    customerSearchQueryOptions(customerSource, settledSearch),
  );
  const customerName =
    customerChoice?.code === filters.customer
      ? customerChoice?.companyName
      : list?.orders.find((order) => order.customer.code === filters.customer)
          ?.customer.companyName;

  // The filters as the page holds them right now. Two controls can change the
  // address before the page renders again (a typed seller that settles as a
  // customer is chosen); each change must build on the other, so it is made
  // on this value and not on the filters of the last render.
  const latest = useRef(filters);
  const sent = useRef<string | null>(null);
  // Every finished navigation resets it, even one to the same address (the menu
  // link can replace a change still on its way), and before the effects of the
  // filters, which may apply a seller that settled in the same render.
  useLayoutEffect(() => {
    latest.current = parseOrderListFilters(params, canFilterSeller);
    sent.current = null;
  }, [location, params, canFilterSeller]);

  function apply(change: (current: OrderListFilters) => OrderListFilters) {
    const next = change(latest.current);
    const nextParams = orderListSearchParams(next);
    if (nextParams.toString() === (sent.current ?? params.toString())) return;
    sent.current = nextParams.toString();
    latest.current = next;
    setParams(nextParams);
  }

  function clear() {
    setCustomerChoice(undefined);
    setCustomerSearch("");
    apply(() => ({ page: 1 }));
  }

  function selectCustomer(customer?: OrderSummary["customer"]) {
    setCustomerChoice(customer);
    setCustomerSearch("");
    statusRef.current?.focus();
    apply((current) => {
      const next = { ...current, page: 1 };
      if (customer) next.customer = customer.code;
      else delete next.customer;
      return next;
    });
  }

  function goToPage(page: number) {
    resultsRef.current?.focus();
    apply((current) => ({ ...current, page }));
  }

  const forbidden =
    query.error instanceof ApiError && query.error.status === 403;
  const hasFilters = Boolean(
    filters.customer || filters.status || filters.seller,
  );

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeading title={navigationLabel(navigation.orders, role)} />
      {source.kind === "example" ? (
        <SampleNotice>
          Dados de exemplo · estes pedidos não vêm do servidor.
        </SampleNotice>
      ) : role === "SELLER" ? (
        // The list does not say whether the server sends orders (only the
        // order detail does), so real orders keep the notice here.
        <p>{draftNotSentNotice}</p>
      ) : null}
      <OrdersFilters
        appliedSearch={location.search}
        statusRef={statusRef}
        filters={filters}
        customerName={customerName}
        canFilterSeller={canFilterSeller}
        sellers={sellers}
        customers={
          searchReady && !search.isError ? (search.data?.customers ?? []) : []
        }
        customerSearch={customerSearch}
        customerSearchPending={
          customerSearch.trim().length >= 2 &&
          (!searchReady || search.isPending)
        }
        customerSearchError={searchReady && search.isError}
        onSearch={setCustomerSearch}
        onCustomer={selectCustomer}
        onApply={apply}
        onClear={clear}
      />

      <section
        aria-label="Resultados de pedidos"
        tabIndex={-1}
        ref={resultsRef}
        className="border-line bg-surface-raised grid min-w-0 gap-4 rounded-lg border p-4 sm:p-6"
      >
        {query.isError ? (
          <div role="alert" className="grid justify-items-start gap-3">
            <p>
              {forbidden
                ? "Você não tem acesso aos pedidos."
                : "Não foi possível carregar os pedidos."}
            </p>
            {forbidden ? null : (
              <Button variant="secondary" onClick={() => void query.refetch()}>
                Tentar de novo
              </Button>
            )}
          </div>
        ) : !list ? (
          <p role="status" className="ui-loading-status text-ink-muted">
            Carregando pedidos…
          </p>
        ) : list.orders.length > 0 ? (
          <>
            <OrdersTable
              orders={list.orders}
              listSearch={location.search}
              onCustomer={selectCustomer}
              showSeller={canFilterSeller}
            />
            <nav
              aria-label="Paginação de pedidos"
              className="flex flex-wrap items-center gap-3"
            >
              <Button
                variant="secondary"
                size="sm"
                disabled={list.page <= 1}
                onClick={() => goToPage(list.page - 1)}
              >
                Anterior
              </Button>
              <p className="tabular-nums">
                Página {list.page} de {list.totalPages}
              </p>
              <Button
                variant="secondary"
                size="sm"
                disabled={list.page >= list.totalPages || list.page >= 100000}
                onClick={() => goToPage(list.page + 1)}
              >
                Próxima
              </Button>
            </nav>
          </>
        ) : list.totalPages > 0 ? (
          <div className="grid justify-items-start gap-3">
            <p>Nenhum pedido nesta página.</p>
            <Button variant="secondary" onClick={() => goToPage(1)}>
              Ir para a primeira página
            </Button>
          </div>
        ) : (
          <div className="grid justify-items-start gap-3">
            <p>
              {hasFilters
                ? "Nenhum pedido com esses filtros."
                : "Nenhum pedido ainda"}
            </p>
            {hasFilters ? (
              <Button
                variant="secondary"
                onClick={() => {
                  clear();
                  statusRef.current?.focus();
                }}
              >
                Limpar filtros
              </Button>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
