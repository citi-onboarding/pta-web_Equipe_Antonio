import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import {
  CUSTOMER_SEARCH_PAGE_SIZE,
  CUSTOMER_SEARCH_SERVER_LIMIT,
  customerSearchNeedsMore,
  customerSearchRows,
  type CustomersOrders,
} from "@/features/orders/lib/customers-orders";
import {
  customersOrdersQueryOptions,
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

import { useCustomerLookupSource } from "../customer-lookup-source";
import { navigation, navigationLabel, type PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";

// What the list says when it has no rows: loading, empty or failed.
const stateClass =
  "border-line bg-surface-raised shadow-card rounded-lg border p-4 sm:p-6";

export function OrdersPage({ role }: { role: PortalRole }) {
  const source = useOrdersSource(role);
  const customerSource = useCustomerLookupSource(role, source.kind);
  const location = useLocation();
  const today = useRecifeDate();
  const [params, setParams] = useSearchParams();
  const statusRef = useRef<HTMLSelectElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const canFilterSeller = role === "MANAGER" || role === "FINANCE";
  const filters = parseOrderListFilters(params, canFilterSeller);

  // A customer name typed in the search shows, in the table, the orders of
  // the customers it finds. The orders list has no name search, so the page
  // asks for the customers (one request) and then for the first page of
  // orders of a small group of them at a time (CUSTOMER_SEARCH_GROUP_SIZE, one
  // request each). The search has its own pages of CUSTOMER_SEARCH_PAGE_SIZE
  // orders, and reads the next group only when the page shown is not full yet.
  // It never walks through the pages of the list nor reads every customer at
  // once: the server limits requests per minute.
  const [customerSearch, setCustomerSearch] = useState("");
  const typedSearch = customerSearch.trim();
  const searching = typedSearch.length >= 2;
  const settledSearch = useDebouncedValue(customerSearch, 300).trim();
  const searchReady = searching && typedSearch === settledSearch;
  const search = useQuery({
    ...customerSearchQueryOptions(customerSource, settledSearch),
    enabled: searchReady,
  });
  const foundCustomers =
    searchReady && search.isSuccess ? search.data.customers : undefined;
  // The page of the search stays on this screen, not in the address: a new
  // name, status or seller starts it again at the first page.
  const searchKey = JSON.stringify([
    typedSearch,
    filters.status ?? "",
    filters.seller ?? "",
  ]);
  const [searchPaging, setSearchPaging] = useState({
    key: searchKey,
    page: 1,
  });
  // Orders read on an earlier visit to the page are read again, like the
  // list; those read since it opened are shown again for a while.
  const [openedAt] = useState(() => Date.now());
  const matches = useInfiniteQuery({
    ...customersOrdersQueryOptions(
      source,
      foundCustomers?.map((customer) => customer.code) ?? [],
      filters,
      openedAt,
    ),
    enabled: Boolean(foundCustomers?.length),
  });
  const matchedRows =
    foundCustomers?.length && matches.data
      ? customerSearchRows(matches.data.pages)
      : undefined;
  // Every group read: the number of pages is known.
  const allRead = Boolean(matchedRows) && !matches.hasNextPage;
  const loadedCount = matchedRows?.orders.length ?? 0;
  const searchPageCount = Math.max(
    1,
    Math.ceil(loadedCount / CUSTOMER_SEARCH_PAGE_SIZE),
  );
  const askedPage = searchPaging.key === searchKey ? searchPaging.page : 1;
  const searchPage = allRead ? Math.min(askedPage, searchPageCount) : askedPage;
  const needsMore =
    matchedRows !== undefined &&
    customerSearchNeedsMore(loadedCount, searchPage, allRead);
  // The next group is read only while the page asked for is not full, one
  // group at a time, and never again after a failure until a retry.
  // The number of groups read is a dependency too: a fast read may end before
  // the page renders again, leaving the other values as they were.
  const { fetchNextPage } = matches;
  const canFetchMore = !matches.isFetching && !matches.isError;
  const readGroups = matches.data?.pages.length ?? 0;
  useEffect(() => {
    if (needsMore && canFetchMore) void fetchNextPage();
  }, [needsMore, canFetchMore, readGroups, fetchNextPage]);

  // While a name is searched, the paginated list waits: its rows would not be
  // shown and its request would count against the limit.
  const query = useQuery({
    ...ordersListQueryOptions(source, filters),
    enabled: !searching,
  });
  const list =
    !searching && query.isFetchedAfterMount && !query.isError
      ? query.data
      : undefined;
  const found: CustomersOrders | undefined =
    foundCustomers && foundCustomers.length === 0
      ? { orders: [], hasMorePages: false }
      : matchedRows && !needsMore
        ? {
            orders: matchedRows.orders.slice(
              (searchPage - 1) * CUSTOMER_SEARCH_PAGE_SIZE,
              searchPage * CUSTOMER_SEARCH_PAGE_SIZE,
            ),
            hasMorePages: matchedRows.hasMorePages,
          }
        : undefined;
  const [sellers, setSellers] = useState<string[]>([]);
  const shownRows = searching ? found?.orders : list?.orders;
  if (canFilterSeller && shownRows) {
    const next = new Set(sellers);
    for (const row of shownRows) next.add(row.seller);
    if (next.size !== sellers.length) {
      setSellers(
        [...next].sort((first, second) => first.localeCompare(second, "pt-BR")),
      );
    }
  }

  const [customerChoice, setCustomerChoice] =
    useState<OrderSummary["customer"]>();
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

  function searchCustomers(text: string) {
    setCustomerSearch(text);
    // The name search takes the place of a chosen customer, so the address
    // does not keep a filter the table no longer follows.
    if (text.trim().length >= 2 && latest.current.customer) {
      apply((current) => {
        const next = { ...current, page: 1 };
        delete next.customer;
        return next;
      });
    }
  }

  function goToSearchPage(page: number) {
    resultsRef.current?.focus();
    setSearchPaging({ key: searchKey, page });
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
          onSearch={searchCustomers}
          onRemoveCustomer={() => selectCustomer()}
          onApply={apply}
          onClear={clear}
        />

        <section
          aria-label="Resultados de pedidos"
          tabIndex={-1}
          ref={resultsRef}
          className="grid min-w-0 gap-2"
        >
          {searching ? (
            <CustomerSearchResults
              term={typedSearch}
              found={found}
              failed={(searchReady && search.isError) || matches.isError}
              customerCount={foundCustomers?.length ?? 0}
              orderCount={loadedCount}
              allRead={allRead || foundCustomers?.length === 0}
              page={searchPage}
              pageCount={searchPageCount}
              onPage={goToSearchPage}
              listSearch={location.search}
              showSeller={canFilterSeller}
              onCustomer={selectCustomer}
              onRetry={() =>
                void (search.isError
                  ? search.refetch()
                  : matches.isFetchNextPageError
                    ? matches.fetchNextPage()
                    : matches.refetch())
              }
              onClear={clear}
            />
          ) : query.isError ? (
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
                  onClick={() => void query.refetch()}
                >
                  Tentar de novo
                </Button>
              )}
            </div>
          ) : !list ? (
            <p
              role="status"
              className={`ui-loading-status text-ink-muted ${stateClass}`}
            >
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
              <OrdersPagination
                page={list.page}
                pageCount={list.totalPages}
                onPage={goToPage}
              />
            </>
          ) : list.totalPages > 0 ? (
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

/**
 * Moves between pages of the results. The orders list and the name search
 * share it, so both look and behave the same.
 */
function OrdersPagination({
  page,
  pageCount,
  pageCountIsMinimum = false,
  onPage,
}: {
  page: number;
  /** With `pageCountIsMinimum`, there may be more pages than this. */
  pageCount: number;
  pageCountIsMinimum?: boolean;
  onPage: (page: number) => void;
}) {
  return (
    <nav
      aria-label="Paginação de pedidos"
      className="flex flex-wrap items-center justify-center gap-3"
    >
      <Button
        variant="secondary"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Anterior
      </Button>
      <p className="text-ink-muted text-sm tabular-nums">
        {`Página ${page} de ${pageCountIsMinimum ? "pelo menos " : ""}${pageCount}`}
      </p>
      <Button
        variant="secondary"
        size="sm"
        disabled={page >= pageCount || page >= 100000}
        onClick={() => onPage(page + 1)}
      >
        Próxima
      </Button>
    </nav>
  );
}

function CustomerSearchResults({
  term,
  found,
  failed,
  customerCount,
  orderCount,
  allRead,
  page,
  pageCount,
  onPage,
  listSearch,
  showSeller,
  onCustomer,
  onRetry,
  onClear,
}: {
  term: string;
  found?: CustomersOrders;
  failed: boolean;
  customerCount: number;
  /** Orders read so far; all of them once `allRead`. */
  orderCount: number;
  allRead: boolean;
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  listSearch: string;
  showSeller: boolean;
  onCustomer: (customer: OrderSummary["customer"]) => void;
  onRetry: () => void;
  onClear: () => void;
}) {
  if (failed) {
    return (
      <div
        role="alert"
        className={`grid justify-items-start gap-3 ${stateClass}`}
      >
        <p>Não foi possível buscar os pedidos.</p>
        <Button variant="secondary" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (!found) {
    return (
      <p
        role="status"
        className={`ui-loading-status text-ink-muted ${stateClass}`}
      >
        Buscando pedidos…
      </p>
    );
  }
  if (orderCount === 0) {
    return (
      <div className={`grid justify-items-start gap-3 ${stateClass}`}>
        <p role="status">Nenhum pedido de cliente com esse nome.</p>
        <Button variant="secondary" onClick={onClear}>
          Limpar filtros
        </Button>
      </div>
    );
  }
  const paged = pageCount > 1;
  const firstOrder = (page - 1) * CUSTOMER_SEARCH_PAGE_SIZE + 1;
  const lastOrder = firstOrder + found.orders.length - 1;
  const orderRange =
    firstOrder === lastOrder
      ? `pedido ${firstOrder}`
      : `pedidos ${firstOrder}–${lastOrder}`;
  const mayHaveMore = customerCount >= CUSTOMER_SEARCH_SERVER_LIMIT;
  // Until every group is read, the orders read so far are only the least
  // there is.
  const count = !allRead
    ? `Pelo menos ${orderCount} pedidos`
    : orderCount === 1
      ? "1 pedido"
      : `${orderCount} pedidos`;
  return (
    <>
      <p role="status" className="text-ink">
        {count} de clientes com “{term}”
        {paged ? (
          <span className="text-ink-muted tabular-nums">
            {" · "}
            {orderRange}
          </span>
        ) : null}
        .
      </p>
      {found.hasMorePages || mayHaveMore ? (
        <p className="text-ink-muted text-sm">
          {found.hasMorePages
            ? "Alguns clientes têm mais pedidos: escolha o nome do cliente para ver todos."
            : null}
          {found.hasMorePages && mayHaveMore ? " " : null}
          {mayHaveMore
            ? `A busca traz até ${CUSTOMER_SEARCH_SERVER_LIMIT} clientes e pode haver outros com esse nome. Refine a busca se não achar o cliente.`
            : null}
        </p>
      ) : null}
      <OrdersTable
        orders={found.orders}
        listSearch={listSearch}
        onCustomer={onCustomer}
        showSeller={showSeller}
      />
      {paged ? (
        <OrdersPagination
          page={page}
          pageCount={pageCount}
          pageCountIsMinimum={!allRead}
          onPage={onPage}
        />
      ) : null}
    </>
  );
}
