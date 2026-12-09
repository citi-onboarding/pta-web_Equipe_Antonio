import { Link } from "react-router-dom";

import { formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";
import { DataTable } from "@/shared/ui/data-table";
import type { DataTableColumn } from "@/shared/ui/data-table";
import { StatusChip } from "@/shared/ui/status-chip";

import type { ChurnRiskCustomer } from "../types/churn-risk";
import { ContactButton } from "./contact-button";
import { RiskBandChip } from "./risk-band-chip";

export function ChurnRiskTable({
  customers,
  role,
  pendingCode,
  errorCode,
  onContact,
}: {
  customers: readonly ChurnRiskCustomer[];
  role: "MANAGER" | "SELLER";
  pendingCode: string | null;
  errorCode: string | null;
  onContact: (customer: ChurnRiskCustomer) => void;
}) {
  const sellerColumn: DataTableColumn<ChurnRiskCustomer> = {
    header: "Vendedor",
    cell: (customer) => customer.seller.trim() || "Sem vendedor",
  };

  const columns: DataTableColumn<ChurnRiskCustomer>[] = [
    {
      header: "Cliente",
      cell: (customer) => (
        <div className="flex flex-col items-start gap-1">
          <span>{customer.companyName}</span>
          <span className="text-ink-muted text-caption font-sans font-normal">
            {customer.segment.trim()
              ? `${customer.segment} · ${customer.customerCode}`
              : customer.customerCode}
          </span>
          <Link
            to={`/clientes/${encodeURIComponent(customer.customerCode)}`}
            aria-label={`Ver ficha de ${customer.companyName}`}
            className="text-azul hover:text-azul-hover text-caption font-sans font-semibold underline underline-offset-4"
          >
            Ver ficha
          </Link>
        </div>
      ),
    },
    {
      header: "Faixa",
      labelled: false,
      cell: (customer) => <RiskBandChip band={customer.band} />,
    },
    {
      header: "Motivo",
      wide: true,
      cell: (customer) => (
        <span className="block text-left font-normal">
          {customer.mainReason}
        </span>
      ),
    },
    ...(role === "MANAGER" ? [sellerColumn] : []),
    {
      header: "Última compra",
      cell: (customer) =>
        customer.lastPurchaseOn
          ? formatCivilDate(customer.lastPurchaseOn)
          : "Sem compra registrada",
    },
    {
      header: "Fat. 12 meses",
      cell: (customer) => formatCents(customer.revenue12mCents),
    },
    {
      header: "Contato",
      wide: true,
      cell: (customer) =>
        customer.contactedAt ? (
          <div className="flex flex-col items-start gap-1 @3xl:items-center">
            <StatusChip tone="ok" label="Contato registrado" />
            <span className="text-ink-muted text-caption font-normal">
              Contato em{" "}
              {formatRecifeDateTime(parseAbsolute(customer.contactedAt))}
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-1 @3xl:items-center">
            <ContactButton
              role={role}
              busy={pendingCode === customer.customerCode}
              disabled={
                pendingCode !== null && pendingCode !== customer.customerCode
              }
              onClick={() => onContact(customer)}
            />
            <span className="text-ink-muted text-caption font-normal">
              Sem contato registrado
            </span>
            {errorCode === customer.customerCode ? (
              <p role="alert" className="text-bad text-caption font-normal">
                Não foi possível marcar o contato. Tente de novo.
              </p>
            ) : null}
          </div>
        ),
    },
  ];

  return (
    <DataTable
      label="Clientes em risco"
      columns={columns}
      rows={customers}
      rowKey={(customer) => customer.customerCode}
      needsAttention={(customer) => customer.band === "high"}
    />
  );
}
