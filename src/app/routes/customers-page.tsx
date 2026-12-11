import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";

import {
  customerRecentQueryOptions,
  customerSearchQueryOptions,
} from "@/features/customer-lookup/queries/customer-lookup-queries";
import type { CustomerLookupSource } from "@/features/customer-lookup/api/customer-lookup-source";
import { CustomerResultsList } from "@/features/customer-lookup/components/customer-results-list";
import {
  mergeRecentCustomers,
  useRecentHistory,
} from "@/features/customer-lookup/lib/recent-customers-history";
import { ContractNotices } from "@/features/contracts/components/contract-notices";
import {
  CustomerErrorState,
  CustomerLoadingState,
  CustomerSampleNotice,
} from "@/features/customer-lookup/components/customer-search-states";
import { SampleSearches } from "@/features/customer-lookup/components/sample-searches";
import { formatCivilDayMonth } from "@/shared/lib/civil-date";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { useRecifeDate } from "@/shared/lib/use-recife-date";
import {
  SHORT_SEARCH_HINT,
  useShortSearchHint,
} from "@/shared/lib/use-short-search-hint";
import { FilterField, filterControl } from "@/shared/ui/filter-panel";
import { PageHeading } from "@/shared/ui/page-heading";

import {
  MAX_CUSTOMER_SEARCH_LENGTH,
  customerListReturnFromState,
  customerSearchFromState,
  customerSearchState,
  typedCustomerSearchState,
  wasTypedInField,
} from "../customer-search-memory";
import { useCustomerLookupSource } from "../customer-lookup-source";
import type { CustomerListReturn } from "../customer-search-memory";
import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";
import { useNoticesSource } from "../notices-source";

function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    event.button === 0 &&
    !event.defaultPrevented &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey
  );
}

function isInViewport(element: Element): boolean {
  const { top, bottom } = element.getBoundingClientRect();
  // The header stays over the top of the page, which has this padding for it.
  const covered = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(
      "scroll-padding-top",
    ),
  );
  return top >= (covered || 0) && bottom <= window.innerHeight;
}

/**
 * Puts the list back where it was when the record was opened: the opened
 * customer's link gets focus and the page its scroll position. When that
 * position no longer shows the customer, the page scrolls to the customer.
 */
function restoreListPosition(
  container: HTMLElement,
  { scrollY, openedCode }: CustomerListReturn,
) {
  const href =
    openedCode === null ? null : `/clientes/${encodeURIComponent(openedCode)}`;
  const link =
    href === null
      ? undefined
      : [...container.querySelectorAll("a")].find(
          (anchor) => anchor.getAttribute("href") === href,
        );
  link?.focus({ preventScroll: true });
  if (scrollY !== null) window.scrollTo({ top: scrollY, left: 0 });
  if (link && (scrollY === null || !isInViewport(link)))
    link.scrollIntoView({ block: "center" });
}

function SellerContractNotices({
  customerSourceKind,
}: {
  customerSourceKind: CustomerLookupSource["kind"];
}) {
  const noticesSource = useNoticesSource("SELLER");

  if (customerSourceKind !== noticesSource.kind) return null;

  return <ContractNotices source={noticesSource} role="SELLER" />;
}

function CustomerSearch({
  role,
  source,
  text,
  settledText,
  search,
  userId,
  restore,
  onRestored,
  onOpen,
}: {
  role: PortalRole;
  source: CustomerLookupSource;
  text: string;
  settledText: string;
  search: string;
  userId: string;
  /** A list position to bring back once the current results are shown. */
  restore: CustomerListReturn | null;
  onRestored: () => void;
  onOpen: (event: MouseEvent<HTMLAnchorElement>, code: string) => void;
}) {
  // The last term that answered: its results stay on screen while a newer
  // search is pending. Only the term is kept; the data stays in the query cache.
  const [shownTerm, setShownTerm] = useState<string | null>(null);
  const currentTerm = text === settledText ? text : null;
  const terms = [...new Set([currentTerm, shownTerm])].filter(
    (term): term is string => term !== null,
  );
  const queries = useQueries({
    queries: terms.map((term) => customerSearchQueryOptions(source, term)),
  });
  const current =
    currentTerm === null ? undefined : queries[terms.indexOf(currentTerm)];
  const shown =
    shownTerm === null ? undefined : queries[terms.indexOf(shownTerm)];
  const results = useRef<HTMLDivElement>(null);
  const currentShown = current?.data !== undefined;

  // Runs after the current results are in the page and before it is painted.
  useLayoutEffect(() => {
    if (restore === null || !currentShown || results.current === null) return;
    restoreListPosition(results.current, restore);
    onRestored();
  }, [restore, currentShown, onRestored]);

  // State adjusted during render; both branches settle on the next pass.
  if (current?.isSuccess) {
    if (shownTerm !== currentTerm) setShownTerm(currentTerm);
  } else if (shownTerm !== null && (current?.isError || shown?.isError)) {
    // A failure removes the kept results for good.
    setShownTerm(null);
  }

  if (current?.isError) {
    return <CustomerErrorState onRetry={() => void current.refetch()} />;
  }
  const data = current?.data ?? (shown?.isError ? undefined : shown?.data);
  if (data === undefined) return <CustomerLoadingState />;
  const updating = current?.data === undefined;
  return (
    <div className="relative">
      {/* Sits in the gap above the list, so the results do not move. */}
      <p
        role="status"
        className={
          updating
            ? "text-ink-muted absolute -top-5 right-0 text-xs"
            : "sr-only"
        }
      >
        {updating ? "Atualizando…" : ""}
      </p>
      <div ref={results} aria-busy={updating} className="grid gap-4">
        {data.customers.length === 20 ? (
          <p className="text-ink-muted text-sm">
            Mostrando os 20 primeiros. Refine a busca.
          </p>
        ) : null}
        <CustomerResultsList
          customers={data.customers}
          showSeller={role !== "SELLER"}
          linkState={customerSearchState(search, userId)}
          onOpen={onOpen}
        />
      </div>
    </div>
  );
}

function RecentCustomers({
  role,
  source,
  userId,
}: {
  role: PortalRole;
  source: CustomerLookupSource;
  userId: string;
}) {
  // The customers opened in this browser come first; the server's recent
  // customers fill the remaining boxes.
  const history = useRecentHistory(userId);
  const query = useQuery(customerRecentQueryOptions(source));
  let content;
  if (history.length === 0 && query.isPending) {
    content = <CustomerLoadingState />;
  } else if (history.length === 0 && query.isError) {
    content = <CustomerErrorState onRetry={() => void query.refetch()} />;
  } else {
    content = (
      <CustomerResultsList
        customers={mergeRecentCustomers(
          history,
          query.isSuccess ? query.data.customers : [],
        )}
        showSeller={role !== "SELLER"}
        heading="h3"
        emptyMessage="Nenhum cliente recente. Busque um cliente pelo nome, código ou CNPJ."
      />
    );
  }
  return (
    <section aria-labelledby="recent-customers-heading" className="grid gap-4">
      <h2
        id="recent-customers-heading"
        className="font-display text-xl font-semibold"
      >
        Recentes
      </h2>
      {content}
    </section>
  );
}

export function CustomersPage({
  role,
  userId,
}: {
  role: PortalRole;
  /** The signed-in user: history entries written for anyone else are ignored. */
  userId: string;
}) {
  // The search is remembered in the state of the list's history entry, so a
  // record's back link and the browser back button return to it while the
  // address stays /clientes. The field owns the text while typing; a
  // navigation it did not make (the menu link, the back link) replaces it.
  const searchInput = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const today = useRecifeDate();
  const rememberedSearch = customerSearchFromState(location.state, userId);
  const [search, setSearch] = useState(rememberedSearch);
  // Where the list was when a record was opened, brought back once.
  const [pendingReturn, setPendingReturn] = useState(() =>
    rememberedSearch
      ? customerListReturnFromState(location.state, userId)
      : null,
  );
  const [seenEntry, setSeenEntry] = useState(location.key);
  if (location.key !== seenEntry) {
    setSeenEntry(location.key);
    if (!wasTypedInField(location.state, userId)) {
      setSearch(rememberedSearch);
      setPendingReturn(
        rememberedSearch
          ? customerListReturnFromState(location.state, userId)
          : null,
      );
    }
  }
  const clearPendingReturn = useCallback(() => setPendingReturn(null), []);
  const debouncedSearch = useDebouncedValue(search, 300);
  const source = useCustomerLookupSource(role);
  const trimmedSearch = search.trim();
  const showHint = useShortSearchHint(search);

  function changeSearch(text: string) {
    setSearch(text);
    setPendingReturn(null);
    // One history entry for the list, whatever is typed.
    void navigate(
      { pathname: location.pathname },
      { replace: true, state: typedCustomerSearchState(text, userId) },
    );
  }

  // Opening a record first writes the list position into the list's own
  // history entry, so the browser back button finds it, then opens the
  // record with the same position for its back link. Clicks that open a new
  // tab or window keep the link's default behavior.
  function openRecord(event: MouseEvent<HTMLAnchorElement>, code: string) {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    const position = { scrollY: window.scrollY, openedCode: code };
    const listEntry = customerSearchState(search, userId, position);
    void Promise.resolve(
      navigate(
        { pathname: location.pathname },
        {
          replace: true,
          state: listEntry && { ...listEntry, typedInField: true },
        },
      ),
    ).then(() =>
      navigate(`/clientes/${encodeURIComponent(code)}`, { state: listEntry }),
    );
  }

  return (
    <div className="grid gap-6">
      <PageHeading
        eyebrow={`Cadastro · situação em ${formatCivilDayMonth(today)}`}
        title={navigation.customers.label}
        subtitle="Busque um cliente para ver a ficha, o limite disponível e os títulos vencidos."
      />
      {source.kind === "example" ? <CustomerSampleNotice /> : null}
      {role === "SELLER" ? (
        <SellerContractNotices customerSourceKind={source.kind} />
      ) : null}
      <form
        aria-label="Busca de clientes"
        className="border-line bg-surface-raised shadow-card hover:border-azul focus-within:border-azul grid min-w-0 cursor-text gap-4 rounded-xl border p-4 transition-colors duration-200 sm:p-6"
        onSubmit={(event) => event.preventDefault()}
        onClick={(event) => {
          const target = event.target as HTMLElement;
          if (target.closest("button, a, input")) return;
          searchInput.current?.focus();
        }}
      >
        <div className="grid min-w-0 gap-3">
          <FilterField label="Buscar cliente">
            <input
              ref={searchInput}
              type="search"
              maxLength={MAX_CUSTOMER_SEARCH_LENGTH}
              value={search}
              aria-describedby={showHint ? "customer-search-hint" : undefined}
              onChange={(event) => changeSearch(event.currentTarget.value)}
              placeholder="Buscar por nome, código ou CNPJ (com ou sem pontuação)"
              className={`${filterControl} min-h-13 text-lg [&::-webkit-search-cancel-button]:appearance-none`}
            />
          </FilterField>
          {/* Always mounted, so the hint is announced when it appears. */}
          <p id="customer-search-hint" role="status" className="empty:hidden">
            {showHint ? SHORT_SEARCH_HINT : ""}
          </p>
          {source.kind === "example" ? (
            <SampleSearches onChoose={changeSearch} />
          ) : null}
        </div>
      </form>
      {trimmedSearch.length === 0 && (
        <RecentCustomers role={role} source={source} userId={userId} />
      )}
      {trimmedSearch.length >= 2 && (
        <CustomerSearch
          role={role}
          source={source}
          text={trimmedSearch}
          settledText={debouncedSearch.trim()}
          search={search}
          userId={userId}
          restore={pendingReturn}
          onRestored={clearPendingReturn}
          onOpen={openRecord}
        />
      )}
    </div>
  );
}
