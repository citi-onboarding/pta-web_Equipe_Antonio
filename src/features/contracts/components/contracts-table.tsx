import type { ReactNode } from "react";

import { formatCivilDate } from "@/shared/lib/civil-date";

import type { ContractList } from "../types/contracts";
import { SituationChip } from "./situation-chip";

const headerClass = "py-2 pr-2 align-bottom font-semibold";
// Below `sm` each row becomes a two-column block: the header row stays for
// assistive technology (visually hidden) and each cell shows its own label.
// Changing `display` can make WebKit drop the table semantics, so every part
// names its role explicitly and the cells keep their column headers.
const cellClass = "py-2 pr-2 align-top break-words max-sm:block max-sm:p-0";

/** The column name above a value on narrow screens only. */
function MobileLabel({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      data-mobile-label=""
      className="font-display text-ink-muted block text-sm font-semibold sm:hidden"
    >
      {children}
    </span>
  );
}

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
        <table
          role="table"
          className="w-full border-collapse text-left text-sm max-sm:block"
        >
          <thead role="rowgroup" className="max-sm:sr-only">
            <tr role="row" className="border-line border-b">
              <th scope="col" role="columnheader" className={headerClass}>
                Cliente
              </th>
              <th scope="col" role="columnheader" className={headerClass}>
                Número
              </th>
              <th scope="col" role="columnheader" className={headerClass}>
                Fim da vigência
              </th>
              <th scope="col" role="columnheader" className={headerClass}>
                Data limite de aviso
              </th>
              <th scope="col" role="columnheader" className={headerClass}>
                Situação
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="max-sm:block">
            {list.contracts.map((contract) => (
              <tr
                key={contract.number}
                role="row"
                className="ui-list-item border-line border-b max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-4 max-sm:gap-y-3 max-sm:py-4"
              >
                <td
                  role="cell"
                  className={`${cellClass} font-semibold max-sm:col-span-2`}
                >
                  {contract.customer.companyName}
                </td>
                <td role="cell" className={cellClass}>
                  <MobileLabel>Número</MobileLabel>
                  <span className="flex flex-wrap items-center gap-1">
                    <span className="tabular-nums">{contract.number}</span>
                    {contract.hasAmendment ? (
                      <span className="font-display border-line-forte text-ink-muted rounded-sm border px-1 text-sm font-semibold">
                        Aditivo
                      </span>
                    ) : null}
                  </span>
                </td>
                <td role="cell" className={`${cellClass} tabular-nums`}>
                  <MobileLabel>Fim da vigência</MobileLabel>
                  {formatCivilDate(contract.endsOn)}
                </td>
                <td role="cell" className={`${cellClass} tabular-nums`}>
                  <MobileLabel>Data limite de aviso</MobileLabel>
                  {formatCivilDate(contract.noticeDeadline)}
                </td>
                <td role="cell" className={cellClass}>
                  <MobileLabel>Situação</MobileLabel>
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
