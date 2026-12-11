import { useState } from "react";

import { Button } from "@/shared/ui/button";

import {
  filterContracts,
  sortContracts,
  type ContractSort,
  type SituationFilter,
} from "../lib/contract-view";
import type { ContractList } from "../types/contracts";
import { ContractsSummary } from "./contracts-summary";
import { ContractsTable } from "./contracts-table";

const PAGE_SIZE = 25;

const sortOptions: readonly { value: ContractSort; label: string }[] = [
  { value: "ends", label: "Fim da vigência" },
  { value: "notice", label: "Data limite de aviso" },
];

/** Summary cards, search, sort and the table, with the filters kept here. */
export function ContractsExplorer({ list }: { list: ContractList }) {
  const [query, setQuery] = useState("");
  const [situation, setSituation] = useState<SituationFilter>("all");
  const [sort, setSort] = useState<ContractSort>("notice");
  const [shown, setShown] = useState(PAGE_SIZE);

  if (list.contracts.length === 0) {
    return <ContractsTable list={list} />;
  }

  const matching = sortContracts(
    filterContracts(list.contracts, { query, situation }),
    sort,
  );
  const visible = matching.slice(0, shown);
  const filtered = query.trim() !== "" || situation !== "all";
  const total = list.contracts.length;

  const clear = () => {
    setQuery("");
    setSituation("all");
    setShown(PAGE_SIZE);
  };

  return (
    <div className="ct-stack">
      <ContractsSummary
        list={list}
        selected={situation}
        onSelect={(next) => {
          setSituation(next);
          setShown(PAGE_SIZE);
        }}
      />
      <form
        aria-label="Filtros de contratos"
        className="ct-toolbar"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="ct-search">
          <span className="sr-only">Buscar contrato</span>
          <input
            type="search"
            className="ct-search-input ui-field"
            value={query}
            placeholder="Buscar por cliente, código ou número"
            onChange={(event) => {
              setQuery(event.target.value);
              setShown(PAGE_SIZE);
            }}
          />
        </label>
        <div className="ct-sort">
          <span className="ct-sort-label">Ordenar por</span>
          <div
            role="group"
            aria-label="Ordenar por"
            className="risk-band-group"
          >
            {sortOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={sort === option.value}
                className="risk-band-pill ui-interactive"
                onClick={() => setSort(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <p role="status" className="ct-count">
          {filtered
            ? `${matching.length} de ${total} contratos`
            : `${total} ${total === 1 ? "contrato" : "contratos"}`}
        </p>
      </form>
      {matching.length === 0 ? (
        <div className="ct-empty">
          <p className="text-ink">
            Nenhum contrato encontrado para os filtros selecionados.
          </p>
          <Button variant="secondary" size="sm" onClick={clear}>
            Limpar filtros
          </Button>
        </div>
      ) : (
        <>
          <div className="ct-table">
            <ContractsTable list={{ ...list, contracts: visible }} />
          </div>
          {matching.length > visible.length ? (
            <div className="ct-footer">
              <p className="ct-count">
                Mostrando {visible.length} de {matching.length}
              </p>
              <Button
                variant="secondary"
                onClick={() => setShown((count) => count + PAGE_SIZE)}
              >
                Ver mais
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
