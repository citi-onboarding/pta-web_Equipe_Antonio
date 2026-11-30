import { useState } from "react";
import { useQueries } from "@tanstack/react-query";

import { customerSearchQueryOptions } from "@/features/customer-lookup/queries/customer-lookup-queries";
import type { CustomerLookupSource } from "@/features/customer-lookup/api/customer-lookup-source";
import { CustomerResultsList } from "@/features/customer-lookup/components/customer-results-list";
import {
  CustomerErrorState,
  CustomerLoadingState,
  CustomerSampleNotice,
} from "@/features/customer-lookup/components/customer-search-states";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { PageHeading } from "@/shared/ui/page-heading";

import { useCustomerLookupSource } from "../customer-lookup-source";
import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";

function CustomerSearch({
  role,
  source,
  text,
  settledText,
}: {
  role: PortalRole;
  source: CustomerLookupSource;
  text: string;
  settledText: string;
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
          updating ? "absolute -top-5 right-0 text-xs opacity-75" : "sr-only"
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
        />
      </div>
    </div>
  );
}

export function CustomersPage({ role }: { role: PortalRole }) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const source = useCustomerLookupSource(role);
  const trimmedSearch = search.trim();

  return (
    <div className="grid gap-6">
      <PageHeading title={navigation.customers.label} />
      {source.kind === "example" ? <CustomerSampleNotice /> : null}
      <p className="opacity-75">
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
          maxLength={100}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          placeholder="Buscar por nome, código ou CNPJ (com ou sem pontuação)"
          className="bg-surface text-ink border-line-forte placeholder:text-ink-muted min-h-12 min-w-0 rounded-md border px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current [&::-webkit-search-cancel-button]:appearance-none"
        />
      </div>
      {trimmedSearch.length < 2 ? (
        <p>Digite ao menos 2 caracteres para buscar.</p>
      ) : (
        <CustomerSearch
          role={role}
          source={source}
          text={trimmedSearch}
          settledText={debouncedSearch.trim()}
        />
      )}
    </div>
  );
}
