import { Link } from "react-router-dom";

import { formatCivilDate } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import { DataTable, type DataTableColumn } from "@/shared/ui/data-table";

import { relativeDays } from "../lib/contract-view";
import type { Contract, ContractList } from "../types/contracts";
import { SituationChip } from "./situation-chip";

/** A date with how far it is from the server's reference date. */
function DateCell({ date, asOf }: { date: CivilDate; asOf: CivilDate }) {
  return (
    <span className="inline-flex flex-col @3xl:items-center">
      <span>{formatCivilDate(date)}</span>
      <span
        data-relative=""
        className="text-ink-muted text-caption font-normal"
      >
        {relativeDays(asOf, date)}
      </span>
    </span>
  );
}

function columnsFor(asOf: CivilDate): readonly DataTableColumn<Contract>[] {
  return [
    {
      header: "Cliente",
      cell: (contract) => (
        <Link
          to={`/clientes/${encodeURIComponent(contract.customer.code)}`}
          className="ui-interactive text-ink hover:text-azul decoration-azul/60 rounded-sm underline-offset-4 hover:underline"
        >
          {contract.customer.companyName}
        </Link>
      ),
    },
    {
      header: "Número",
      cell: (contract) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span>{contract.number}</span>
          {contract.hasAmendment ? (
            <span className="font-display text-caption text-ink bg-azul-bg ring-azul/60 rounded-full px-2 leading-5 font-semibold ring-1 ring-inset">
              Aditivo
            </span>
          ) : null}
        </span>
      ),
    },
    {
      header: "Fim da vigência",
      cell: (contract) => <DateCell date={contract.endsOn} asOf={asOf} />,
    },
    {
      header: "Data limite de aviso",
      cell: (contract) => (
        <DateCell date={contract.noticeDeadline} asOf={asOf} />
      ),
    },
    {
      header: "Situação",
      cell: (contract) => (
        <SituationChip
          situation={contract.situation}
          noticeDeadline={contract.noticeDeadline}
        />
      ),
    },
  ];
}

// A deadline already past, or close, asks for a decision now.
function needsAttention(contract: Contract) {
  return (
    contract.situation === "notice_overdue" ||
    contract.situation === "notify_by"
  );
}

/**
 * Contracts in the order the API returns them (nearest notice deadline first).
 * Nothing here compares dates: the situation comes from the server.
 */
export function ContractsTable({ list }: { list: ContractList }) {
  if (list.contracts.length === 0) {
    return (
      <p className="border-line bg-surface-raised shadow-card rounded-lg border p-4 sm:p-6">
        Nenhum contrato cadastrado
      </p>
    );
  }
  return (
    <DataTable
      label="Contratos"
      columns={columnsFor(list.asOf)}
      rows={list.contracts}
      rowKey={(contract) => contract.number}
      needsAttention={needsAttention}
    />
  );
}
