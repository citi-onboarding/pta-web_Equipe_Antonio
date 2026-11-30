import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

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

function SettledCustomerSearch({
  role,
  search,
  source,
}: {
  role: PortalRole;
  search: string;
  source: CustomerLookupSource;
}) {
  const query = useQuery(customerSearchQueryOptions(source, search));
  if (query.isError) {
    return <CustomerErrorState onRetry={() => void query.refetch()} />;
  }
  if (query.data === undefined) return <CustomerLoadingState />;
  return (
    <div className="grid gap-4">
      {query.data.customers.length === 20 ? (
        <p>Mostrando os 20 primeiros. Refine a busca.</p>
      ) : null}
      <CustomerResultsList
        customers={query.data.customers}
        showSeller={role !== "SELLER"}
      />
    </div>
  );
}

export function CustomersPage({ role = "SELLER" }: { role?: PortalRole }) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const source = useCustomerLookupSource(role);
  const trimmedSearch = search.trim();
  const settledSearch = debouncedSearch.trim();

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
          className="bg-surface text-ink border-line-forte placeholder:text-ink-muted min-h-12 min-w-0 rounded-md border px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        />
      </div>
      {trimmedSearch.length < 2 ? (
        <p>Digite ao menos 2 caracteres para buscar.</p>
      ) : trimmedSearch !== settledSearch || settledSearch.length < 2 ? (
        <CustomerLoadingState />
      ) : (
        <SettledCustomerSearch
          role={role}
          search={settledSearch}
          source={source}
        />
      )}
    </div>
  );
}
