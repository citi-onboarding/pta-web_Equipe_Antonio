import { formatCivilDate } from "@/shared/lib/civil-date";

import type { ContractList } from "../types/contracts";
import { SituationChip } from "./situation-chip";

const headerClass = "py-2 pr-2 align-bottom font-semibold";
const cellClass = "py-2 pr-2 align-top break-words";

/**
 * Contracts in the order the API returns them (nearest notice deadline first).
 * Nothing here compares dates: the situation comes from the server.
 */
export function ContractsTable({ list }: { list: ContractList }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink-muted text-sm">
        Situação em {formatCivilDate(list.asOf)}
      </p>
      {list.contracts.length === 0 ? (
        <p>Nenhum contrato cadastrado</p>
      ) : (
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <thead>
            <tr className="border-line border-b">
              <th scope="col" className={headerClass}>
                Cliente
              </th>
              <th scope="col" className={headerClass}>
                Número
              </th>
              <th scope="col" className={headerClass}>
                Fim da vigência
              </th>
              <th scope="col" className={headerClass}>
                Data limite de aviso
              </th>
              <th scope="col" className={headerClass}>
                Situação
              </th>
            </tr>
          </thead>
          <tbody>
            {list.contracts.map((contract) => (
              <tr key={contract.number} className="border-line border-b">
                <td className={`${cellClass} font-medium`}>
                  {contract.customer.companyName}
                </td>
                <td className={cellClass}>
                  <span className="flex flex-wrap items-center gap-1">
                    <span className="tabular-nums">{contract.number}</span>
                    {contract.hasAmendment ? (
                      <span className="font-display border-line-forte text-ink-muted rounded-sm border px-1 text-sm font-semibold">
                        Aditivo
                      </span>
                    ) : null}
                  </span>
                </td>
                <td className={`${cellClass} tabular-nums`}>
                  {formatCivilDate(contract.endsOn)}
                </td>
                <td className={`${cellClass} tabular-nums`}>
                  {formatCivilDate(contract.noticeDeadline)}
                </td>
                <td className={cellClass}>
                  <SituationChip
                    situation={contract.situation}
                    noticeDeadline={contract.noticeDeadline}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
