import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { useCustomerLookupSource } from "@/app/customer-lookup-source";
import { customerRecordQueryOptions } from "@/features/customer-lookup/queries/customer-lookup-queries";

import {
  RHYTHM_TICK_DAYS,
  RHYTHM_WINDOW_DAYS,
  recentPurchaseDays,
  rhythmDots,
  rhythmPosition,
} from "../lib/purchase-rhythm";
import {
  daysBetween,
  formatCivilDate,
  formatCivilDayMonth,
} from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { formatRecifeDayMonth, parseAbsolute } from "@/shared/lib/datetime";
import { DataTable } from "@/shared/ui/data-table";
import type { DataTableColumn } from "@/shared/ui/data-table";

import {
  buildOverdueReason,
  usualPurchaseInterval,
} from "../lib/overdue-reason";
import type { ChurnRiskCustomer } from "../types/churn-risk";
import { ContactButton } from "./contact-button";
import { RiskBandChip } from "./risk-band-chip";

/** Last purchases on a fixed 180-day axis; the dashed tail is the time without ordering. */
function PurchaseRhythm({
  customerCode,
  band,
  revenue12mCents,
  lastPurchaseOn,
  today,
  role,
}: {
  customerCode: string;
  band: "high" | "medium";
  revenue12mCents: number;
  lastPurchaseOn: string | null;
  today: string;
  role: "MANAGER" | "SELLER";
}) {
  const source = useCustomerLookupSource(role);
  const record = useQuery({
    ...customerRecordQueryOptions(source, customerCode),
    staleTime: 10 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    enabled: lastPurchaseOn !== null,
  });
  const issueDays = record.data?.titles.map((title) => title.issuedOn);
  const dots = rhythmDots(
    lastPurchaseOn,
    issueDays ? recentPurchaseDays(issueDays, today) : undefined,
    today,
  );
  const last = dots[0];
  const daysSince = last ? Math.max(0, daysBetween(last, today)) : 0;
  const built = buildOverdueReason({
    daysSince: last ? daysSince : null,
    intervalDays: issueDays ? usualPurchaseInterval(issueDays, today) : null,
    revenue12mCents,
    band,
    lastPurchaseLabel: lastPurchaseOn ? formatCivilDate(lastPurchaseOn) : null,
  });
  const reason = (
    <span className="risk-reason">
      <strong className="risk-reason-headline">{built.headline}</strong>
      {built.details.map((line) => (
        <span key={line} className="risk-reason-line">
          {line}
        </span>
      ))}
    </span>
  );
  if (dots.length === 0) return reason;
  const lastPct = rhythmPosition(last, today);
  const text = `Últimas compras em ${[...dots]
    .reverse()
    .map((day) => formatCivilDayMonth(day))
    .join(", ")}; ${daysSince} dias sem comprar`;
  return (
    <>
      {reason}
      <span role="img" aria-label={text} className="risk-rhythm">
        {RHYTHM_TICK_DAYS.map((tick) => (
          <b
            key={tick}
            className="risk-rhythm-tick"
            style={{
              insetInlineStart: `${((RHYTHM_WINDOW_DAYS - tick) / RHYTHM_WINDOW_DAYS) * 100}%`,
            }}
          />
        ))}
        <i
          className="risk-rhythm-trail"
          style={{ insetInlineEnd: `${100 - lastPct}%` }}
        />
        <i
          className="risk-rhythm-tail"
          data-tip={`${daysSince} dias`}
          style={{ insetInlineStart: `${lastPct}%`, insetInlineEnd: 0 }}
        />
        {dots.map((day) => (
          <i
            key={day}
            className="risk-rhythm-last"
            data-tip={formatCivilDayMonth(day)}
            style={{ insetInlineStart: `${rhythmPosition(day, today)}%` }}
          />
        ))}
        <i className="risk-rhythm-end" data-tip={`${daysSince} dias`} />
      </span>
    </>
  );
}

function riskRecordPath(customer: ChurnRiskCustomer) {
  return `/clientes/${encodeURIComponent(customer.customerCode)}/historico`;
}

export function ChurnRiskTable({
  customers,
  role,
  pendingCode,
  errorCode,
  errorText = "Não foi possível marcar o contato. Tente de novo.",
  onContact,
  asOf,
}: {
  customers: readonly ChurnRiskCustomer[];
  role: "MANAGER" | "SELLER";
  pendingCode: string | null;
  errorCode: string | null;
  /** What failed on the row named by errorCode: the mark or the unmark. */
  errorText?: string;
  onContact: (customer: ChurnRiskCustomer) => void;
  asOf: string;
}) {
  const today = asOf;
  const sellerColumn: DataTableColumn<ChurnRiskCustomer> = {
    header: "Vendedor",
    cell: (customer) => customer.seller.trim() || "Sem vendedor",
  };

  const columns: DataTableColumn<ChurnRiskCustomer>[] = [
    {
      header: "Cliente",
      cell: (customer) => (
        <div className="flex flex-col items-start gap-1">
          {/* The whole card opens the record; this link is its keyboard way. */}
          <Link
            to={riskRecordPath(customer)}
            state={{ from: "risk" }}
            data-risk-link={customer.customerCode}
            aria-label={`Ver ficha de ${customer.companyName}`}
            className="text-ink hover:text-azul font-bold"
          >
            {customer.companyName}
          </Link>
          <span className="text-ink-muted text-caption font-sans font-normal">
            {customer.segment.trim()
              ? `${customer.segment} · ${customer.customerCode}`
              : customer.customerCode}
          </span>
        </div>
      ),
    },
    {
      header: "Faixa",
      labelled: false,
      cell: (customer) => <RiskBandChip band={customer.band} />,
    },
    {
      header: "Motivo e ritmo",
      wide: true,
      cell: (customer) => (
        <div className="flex flex-col items-start gap-2 text-left">
          <PurchaseRhythm
            band={customer.band}
            revenue12mCents={customer.revenue12mCents}
            customerCode={customer.customerCode}
            role={role}
            lastPurchaseOn={customer.lastPurchaseOn}
            today={today}
          />
        </div>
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
      cell: (customer) => (
        <strong className="font-bold">
          {formatCents(customer.revenue12mCents)}
        </strong>
      ),
    },
    {
      header: "Contato",
      wide: true,
      cell: (customer) => (
        <div className="flex flex-col items-start gap-1 @3xl:items-center">
          <ContactButton
            role={role}
            checked={customer.contactedAt !== null}
            busy={pendingCode === customer.customerCode}
            disabled={
              pendingCode !== null && pendingCode !== customer.customerCode
            }
            onClick={() => onContact(customer)}
          />
          {customer.contactedAt ? (
            <span className="text-ok text-caption font-normal">
              Contato em{" "}
              {formatRecifeDayMonth(parseAbsolute(customer.contactedAt))}
            </span>
          ) : (
            <span className="text-ink-muted text-caption font-normal">
              Sem contato registrado
            </span>
          )}
          {errorCode === customer.customerCode ? (
            <p role="alert" className="text-bad text-caption font-normal">
              {errorText}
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
      rowLink={(customer) => ({
        to: riskRecordPath(customer),
        state: { from: "risk" },
      })}
    />
  );
}
