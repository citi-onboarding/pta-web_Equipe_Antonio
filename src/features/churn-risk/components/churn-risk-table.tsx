import { formatCents } from "@/shared/lib/currency";
import { formatCivilDate } from "@/shared/lib/civil-date";
import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";

import type { ChurnRiskCustomer } from "../types/churn-risk";
import { ContactButton } from "./contact-button";
import { RiskBandChip } from "./risk-band-chip";

function Detail({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td
      className={`border-line block border-b py-2 align-top sm:table-cell sm:border-b-0 sm:px-2 ${className}`}
    >
      <span className="font-display text-ink-muted mr-2 font-semibold sm:hidden">
        {label}:
      </span>
      {children}
    </td>
  );
}

export function ChurnRiskTable({
  customers,
  role,
  pendingCode,
  errorCode,
  onContact,
}: {
  customers: ChurnRiskCustomer[];
  role: "MANAGER" | "SELLER";
  pendingCode: string | null;
  errorCode: string | null;
  onContact: (code: string) => void;
}) {
  return (
    <table
      className="block w-full border-collapse text-left text-sm sm:table"
      aria-label="Clientes em risco"
    >
      <thead className="sr-only sm:not-sr-only">
        <tr className="border-line border-b">
          <th scope="col" className="py-2">
            Cliente
          </th>
          {role === "MANAGER" ? (
            <th scope="col" className="py-2">
              Vendedor
            </th>
          ) : null}
          <th scope="col" className="py-2">
            Faixa
          </th>
          <th scope="col" className="py-2">
            Motivo principal
          </th>
          <th scope="col" className="py-2">
            Última compra
          </th>
          <th scope="col" className="py-2">
            Faturamento 12 meses
          </th>
          <th scope="col" className="py-2">
            Contato
          </th>
        </tr>
      </thead>
      <tbody className="block sm:table-row-group">
        {customers.map((customer) => (
          <tr
            key={customer.customerCode}
            className="border-line mb-4 block rounded-md border p-3 sm:mb-0 sm:table-row sm:rounded-none sm:border-x-0 sm:border-t-0 sm:p-0"
          >
            <Detail label="Cliente" className="font-semibold">
              {customer.companyName}
              <span className="text-ink-muted ml-2 font-normal whitespace-nowrap">
                {customer.customerCode}
              </span>
            </Detail>
            {role === "MANAGER" ? (
              <Detail label="Vendedor">{customer.seller}</Detail>
            ) : null}
            <Detail label="Faixa">
              <RiskBandChip band={customer.band} />
            </Detail>
            <Detail label="Motivo principal">{customer.mainReason}</Detail>
            <Detail label="Última compra">
              {customer.lastPurchaseOn
                ? formatCivilDate(customer.lastPurchaseOn)
                : "Sem compra registrada"}
            </Detail>
            <Detail label="Faturamento 12 meses" className="tabular-nums">
              {formatCents(customer.revenue12mCents)}
            </Detail>
            <Detail label="Contato">
              {customer.contactedAt ? (
                `Contato em ${formatRecifeDateTime(parseAbsolute(customer.contactedAt))}`
              ) : role === "SELLER" ? (
                <div className="flex flex-col items-start gap-1">
                  <ContactButton
                    busy={pendingCode === customer.customerCode}
                    onClick={() => onContact(customer.customerCode)}
                  />
                  {errorCode === customer.customerCode ? (
                    <p role="alert" className="text-bad">
                      Não foi possível marcar o contato. Tente de novo.
                    </p>
                  ) : null}
                </div>
              ) : (
                "Ainda não registrado"
              )}
            </Detail>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
