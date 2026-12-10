import type { PortalShareReason } from "../types/monitoring-metrics";

const percent = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2,
});

/** `5000` basis points is `50%`; the browser only formats, never computes. */
export function formatShare(basisPoints: number): string {
  return `${percent.format(basisPoints / 100)}%`;
}

function dayText(day: string): string {
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
}

export function measuredSinceText(day: string | null): string {
  return day === null ? "Ainda sem medição" : `Medido desde ${dayText(day)}`;
}

const reasons: Record<
  Exclude<PortalShareReason, "erp_count_not_started">,
  string
> = {
  erp_count_partial: "Contagem do ERP incompleta neste mês.",
  erp_order_date_missing: "O ERP não informou a data de alguns pedidos.",
  erp_order_listing_unordered: "A lista de pedidos do ERP veio fora de ordem.",
  erp_count_zero: "Nenhum pedido do ERP neste mês.",
  erp_count_below_portal:
    "O total do ERP ficou menor que o do portal; conferindo.",
  portal_writes_off: "O envio de pedidos ao ERP está desligado.",
};

/** Why the share is unavailable; `erpCountSince` is `measuredSince.erpOrderCount`. */
export function reasonText(
  reason: PortalShareReason,
  erpCountSince: string | null,
): string {
  if (reason === "erp_count_not_started") {
    return erpCountSince === null
      ? "O total de pedidos do ERP ainda não começou a ser contado."
      : `O total de pedidos do ERP começou a ser contado em ${dayText(erpCountSince)}.`;
  }
  return reasons[reason];
}
