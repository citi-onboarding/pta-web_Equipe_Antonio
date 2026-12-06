import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { customerSearchQueryOptions } from "@/features/customer-lookup/queries/customer-lookup-queries";
import type { CustomerLookupSource } from "@/features/customer-lookup/api/customer-lookup-source";
import { CustomerResultsList } from "@/features/customer-lookup/components/customer-results-list";
import {
  CustomerErrorState,
  CustomerLoadingState,
  CustomerSampleNotice,
} from "@/features/customer-lookup/components/customer-search-states";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import {
  SHORT_SEARCH_HINT,
  useShortSearchHint,
} from "@/shared/lib/use-short-search-hint";
import { PageHeading } from "@/shared/ui/page-heading";

import { useCustomerLookupSource } from "../customer-lookup-source";
import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";

function CustomerSearch({
  role,
  source,
  text,
  settledText,
  listSearch,
}: {
  role: PortalRole;
  source: CustomerLookupSource;
  text: string;
  settledText: string;
  listSearch: string;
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
      <div aria-busy={updating} className="grid gap-4">
        {data.customers.length === 20 ? (
          <p>Mostrando os 20 primeiros. Refine a busca.</p>
        ) : null}
        <CustomerResultsList
          customers={data.customers}
          showSeller={role !== "SELLER"}
          linkState={{ listSearch }}
        />
      </div>
    </div>
  );
}

const SEARCH_PARAM = "busca";
const MAX_SEARCH_LENGTH = 100;

function listSearchFor(text: string): string {
  return text ? `?${new URLSearchParams({ [SEARCH_PARAM]: text })}` : "";
}

export function CustomersPage({ role }: { role: PortalRole }) {
  // The list address keeps the search, so a record's back link and the
  // browser back button return to it. The field owns the text while typing;
  // an address change it did not make (the menu link, a pasted address)
  // replaces the text.
  const [params, setParams] = useSearchParams();
  const addressSearch = (params.get(SEARCH_PARAM) ?? "").slice(
    0,
    MAX_SEARCH_LENGTH,
  );
  const [search, setSearch] = useState(addressSearch);
  const [writtenSearch, setWrittenSearch] = useState(addressSearch);
  if (addressSearch !== writtenSearch) {
    setWrittenSearch(addressSearch);
    setSearch(addressSearch);
  }
  const debouncedSearch = useDebouncedValue(search, 300);
  const source = useCustomerLookupSource(role);
  const trimmedSearch = search.trim();
  const showHint = useShortSearchHint(search);

  function changeSearch(text: string) {
    setSearch(text);
    setWrittenSearch(text);
    // One history entry for the list, whatever is typed.
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (text) next.set(SEARCH_PARAM, text);
        else next.delete(SEARCH_PARAM);
        return next;
      },
      { replace: true },
    );
  }

  return (
    <div className="grid gap-6">
      <PageHeading title={navigation.customers.label} />
      {source.kind === "example" ? <CustomerSampleNotice /> : null}
      <p className="text-ink-muted">
        {role === "SELLER"
          ? "Mostrando só a sua carteira."
          : "Clientes de todas as carteiras."}
      </p>
      <div className="grid gap-4">
        <label
          htmlFor="customer-search"
          className="font-display text-ink-muted font-semibold"
        >
          Buscar cliente
        </label>
        <input
          id="customer-search"
          type="search"
          maxLength={MAX_SEARCH_LENGTH}
          value={search}
          aria-describedby={showHint ? "customer-search-hint" : undefined}
          onChange={(event) => changeSearch(event.currentTarget.value)}
          placeholder="Buscar por nome, código ou CNPJ (com ou sem pontuação)"
          className="bg-surface text-ink border-line-forte placeholder:text-ink-muted min-h-12 min-w-0 rounded-md border px-4 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {/* Always mounted, so the hint is announced when it appears. */}
        <p id="customer-search-hint" role="status" className="empty:hidden">
          {showHint ? SHORT_SEARCH_HINT : ""}
        </p>
      </div>
      {trimmedSearch.length < 2 ? null : (
        <CustomerSearch
          role={role}
          source={source}
          text={trimmedSearch}
          settledText={debouncedSearch.trim()}
          listSearch={listSearchFor(search)}
        />
      )}
    </div>
  );
}
