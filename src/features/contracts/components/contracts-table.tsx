import { formatCivilDate } from "@/shared/lib/civil-date";
import { DataTable, type DataTableColumn } from "@/shared/ui/data-table";

import type { Contract, ContractList } from "../types/contracts";
import { SituationChip } from "./situation-chip";

const columns: readonly DataTableColumn<Contract>[] = [
  { header: "Cliente", cell: (contract) => contract.customer.companyName },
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
    cell: (contract) => formatCivilDate(contract.endsOn),
  },
  {
    header: "Data limite de aviso",
    cell: (contract) => formatCivilDate(contract.noticeDeadline),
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
      columns={columns}
      rows={list.contracts}
      rowKey={(contract) => contract.number}
      needsAttention={needsAttention}
    />
  );
}
