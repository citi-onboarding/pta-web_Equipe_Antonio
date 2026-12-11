import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

import { OrdersFilters } from "@/features/orders/components/orders-filters";
import { OrdersTable } from "@/features/orders/components/orders-table";
import {
  orderListSearchParams,
  parseOrderListFilters,
  type OrderListFilters,
} from "@/features/orders/lib/order-list-filters";
import { draftNotSentNotice } from "@/features/orders/lib/draft-not-sent-notice";
import {
  allOrdersQueryOptions,
  ordersListQueryOptions,
} from "@/features/orders/queries/order-queries";
import type { OrderSummary } from "@/features/orders/types/order";
import { ApiError } from "@/shared/lib/api/errors";
import { formatCivilDayMonth } from "@/shared/lib/civil-date";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { useRecifeDate } from "@/shared/lib/use-recife-date";
import { Button } from "@/shared/ui/button";
import { PageHeading } from "@/shared/ui/page-heading";
import { SampleNotice } from "@/shared/ui/sample-notice";

import { navigation, navigationLabel, type PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";

// What the list says when it has no rows: loading, empty or failed.
const stateClass =
  "border-line bg-surface-raised shadow-card rounded-lg border p-4 sm:p-6";

function foldText(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function OrdersPage({ role }: { role: PortalRole }) {
  const source = useOrdersSource(role);
  const location = useLocation();
  const today = useRecifeDate();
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
  const searchText =
    customerSearch.trim() === settledSearch && settledSearch.length >= 2
      ? foldText(settledSearch)
      : "";
  const allQuery = useQuery(
    allOrdersQueryOptions(
      source,
      {
        ...(filters.customer ? { customer: filters.customer } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.seller ? { seller: filters.seller } : {}),
      },
      searchText !== "",
    ),
  );
  const all = searchText && !allQuery.isError ? allQuery.data : undefined;
  const [searchPage, setSearchPage] = useState(1);
  const [searchPageFor, setSearchPageFor] = useState(searchText);
  if (searchPageFor !== searchText) {
    setSearchPageFor(searchText);
    setSearchPage(1);
  }
  const matches = all
    ? all.orders.filter((order) =>
        foldText(
          `${order.customer.companyName} ${order.customer.code}`,
        ).includes(searchText),
      )
    : [];
  const searchPageSize = Math.max(all?.pageSize ?? 1, 1);
  const searchTotalPages = Math.ceil(matches.length / searchPageSize);
  const currentSearchPage = Math.min(searchPage, Math.max(searchTotalPages, 1));
  const visibleOrders = searchText
    ? matches.slice(
        (currentSearchPage - 1) * searchPageSize,
        currentSearchPage * searchPageSize,
      )
    : (list?.orders ?? []);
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
    // The button that clears goes away with the last filter.
    statusRef.current?.focus();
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

  const shownPage = searchText ? currentSearchPage : (list?.page ?? 1);
  const shownTotal = searchText ? searchTotalPages : (list?.totalPages ?? 1);
  function changePage(page: number) {
    if (!searchText) return goToPage(page);
    resultsRef.current?.focus();
    setSearchPage(page);
  }
  const failed = searchText ? allQuery.isError : query.isError;
  const failure = searchText ? allQuery.error : query.error;
  const forbidden = failure instanceof ApiError && failure.status === 403;
  const hasFilters = Boolean(
    filters.customer || filters.status || filters.seller,
  );

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeading
        eyebrow={`Pedidos · atualizado em ${formatCivilDayMonth(today)}`}
        title={navigationLabel(navigation.orders, role)}
        subtitle={
          canFilterSeller
            ? "Acompanhe os pedidos da equipe, o status de cada um e o número no ERP."
            : "Acompanhe os seus pedidos, o status de cada um e o número no ERP."
        }
      />
      {source.kind === "example" ? (
        <SampleNotice>
          Dados de exemplo · estes pedidos não vêm do servidor.
        </SampleNotice>
      ) : role === "SELLER" ? (
        // The list does not say whether the server sends orders (only the
        // order detail does), so real orders keep the notice here.
        <p>{draftNotSentNotice}</p>
      ) : null}
      <div className="grid min-w-0 gap-4">
        <OrdersFilters
          appliedSearch={location.search}
          statusRef={statusRef}
          filters={filters}
          customerName={customerName}
          canFilterSeller={canFilterSeller}
          sellers={sellers}
          customerSearch={customerSearch}
          onSearch={(text) => {
            setCustomerSearch(text);
            apply((current) => ({ ...current, page: 1 }));
          }}
          onCustomer={selectCustomer}
          onApply={apply}
          onClear={clear}
        />

        <section
          aria-label="Resultados de pedidos"
          tabIndex={-1}
          ref={resultsRef}
          className="grid min-w-0 gap-2"
        >
          {failed ? (
            <div
              role="alert"
              className={`grid justify-items-start gap-3 ${stateClass}`}
            >
              <p>
                {forbidden
                  ? "Você não tem acesso aos pedidos."
                  : "Não foi possível carregar os pedidos."}
              </p>
              {forbidden ? null : (
                <Button
                  variant="secondary"
                  onClick={() =>
                    void (searchText ? allQuery.refetch() : query.refetch())
                  }
                >
                  Tentar de novo
                </Button>
              )}
            </div>
          ) : searchText && !all ? (
            <p
              role="status"
              className={`ui-loading-status text-ink-muted ${stateClass}`}
            >
              Buscando em todos os pedidos…
            </p>
          ) : !searchText && !list ? (
            <p
              role="status"
              className={`ui-loading-status text-ink-muted ${stateClass}`}
            >
              Carregando pedidos…
            </p>
          ) : searchText && matches.length === 0 ? (
            <div className={`grid justify-items-start gap-3 ${stateClass}`}>
              <p>Nenhum pedido de cliente com esse nome.</p>
              <Button variant="secondary" onClick={clear}>
                Limpar filtros
              </Button>
            </div>
          ) : searchText || (list && list.orders.length > 0) ? (
            <>
              {all?.capped ? (
                <p role="note" className="text-ink-muted text-sm">
                  A busca olhou só os primeiras 100 páginas de pedidos. Use os
                  filtros para refinar.
                </p>
              ) : null}
              <OrdersTable
                orders={visibleOrders}
                listSearch={location.search}
                onCustomer={selectCustomer}
                showSeller={canFilterSeller}
              />
              <nav
                aria-label="Paginação de pedidos"
                className="flex flex-wrap items-center justify-center gap-3"
              >
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={shownPage <= 1}
                  onClick={() => changePage(shownPage - 1)}
                >
                  Anterior
                </Button>
                <p className="text-ink-muted text-sm tabular-nums">
                  Página {shownPage} de {shownTotal}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={shownPage >= shownTotal || shownPage >= 100000}
                  onClick={() => changePage(shownPage + 1)}
                >
                  Próxima
                </Button>
              </nav>
            </>
          ) : list && list.totalPages > 0 ? (
            <div className={`grid justify-items-start gap-3 ${stateClass}`}>
              <p>Nenhum pedido nesta página.</p>
              <Button variant="secondary" onClick={() => goToPage(1)}>
                Ir para a primeira página
              </Button>
            </div>
          ) : (
            <div className={`grid justify-items-start gap-3 ${stateClass}`}>
              <p>
                {hasFilters
                  ? "Nenhum pedido com esses filtros."
                  : "Nenhum pedido ainda"}
              </p>
              {hasFilters ? (
                <Button variant="secondary" onClick={clear}>
                  Limpar filtros
                </Button>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
