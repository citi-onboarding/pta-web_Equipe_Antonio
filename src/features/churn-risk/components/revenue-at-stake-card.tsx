import { useEffect, useRef, useState } from "react";

import { formatCents } from "@/shared/lib/currency";

import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";

import {
  formatCompactCents,
  maxStripBlocks,
  splitStripCustomers,
} from "../lib/revenue-strip";
import type { ChurnRiskCustomer } from "../types/churn-risk";

/** Scrolls to the customer's row, highlights it and focuses its record link. */
function focusCustomerRow(code: string) {
  const link = Array.from(
    document.querySelectorAll<HTMLElement>("[data-risk-link]"),
  ).find((element) => element.dataset.riskLink === code);
  if (!link) return;
  const row = link.closest("tr");
  link.scrollIntoView?.({ block: "center", behavior: "smooth" });
  link.focus({ preventScroll: true });
  if (row) {
    row.setAttribute("data-highlight", "true");
    window.setTimeout(() => row.removeAttribute("data-highlight"), 1800);
  }
}

/** Proportional revenue bar (same order as the table) showing how much of the filtered portfolio has recorded contact. */
export function RevenueAtStakeCard({
  customers,
}: {
  customers: readonly ChurnRiskCustomer[];
}) {
  const totalCents = customers.reduce(
    (sum, customer) => sum + Math.max(0, customer.revenue12mCents),
    0,
  );
  const contactedCents = customers.reduce(
    (sum, customer) =>
      sum + (customer.contactedAt ? Math.max(0, customer.revenue12mCents) : 0),
    0,
  );
  const barRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = barRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const { shown, rest, restCents } = splitStripCustomers(
    customers,
    maxStripBlocks(width),
  );

  return (
    <Card
      title="Faturamento em jogo"
      action={
        <p className="text-ink-muted text-sm tabular-nums">
          <strong className="font-display text-ink text-base font-extrabold">
            {formatCents(contactedCents)}
          </strong>{" "}
          de {formatCents(totalCents)} já com contato registrado
        </p>
      }
    >
      {/* Main customers share the width by revenue; the rest collapse into one fixed "outros" block, so the strip never overflows. */}
      <div ref={barRef} className="risk-revenue-bar">
        {shown.map((customer) => {
          const weight = customer.revenue12mCents;
          const state = customer.contactedAt ? "contacted" : customer.band;
          const bandLabel =
            customer.band === "high" ? "Risco alto" : "Risco médio";
          return (
            <button
              key={customer.customerCode}
              type="button"
              className="risk-revenue-segment"
              data-state={state}
              style={{ flexGrow: weight }}
              aria-label={`${customer.companyName}, ${formatCents(weight)}, ${bandLabel}${customer.contactedAt ? ", contato registrado" : ""}`}
              data-tip={`${customer.companyName} · ${formatCents(weight)} · ${bandLabel}`}
              onClick={() => focusCustomerRow(customer.customerCode)}
            >
              <span aria-hidden="true" className="risk-revenue-label">
                <span className="risk-revenue-name">
                  {customer.contactedAt ? (
                    <Icon name="check" size={12} />
                  ) : null}
                  <span data-text={customer.companyName} />
                </span>
                <span
                  className="risk-revenue-value risk-revenue-full"
                  data-text={formatCents(weight)}
                />
                <span
                  className="risk-revenue-value risk-revenue-compact"
                  data-text={formatCompactCents(weight)}
                />
              </span>
            </button>
          );
        })}
        {rest.length > 0 ? (
          <div
            className="risk-revenue-segment risk-revenue-others"
            data-state="others"
            data-testid="risk-revenue-others"
            tabIndex={0}
            role="group"
            aria-label={`Mais ${rest.length} clientes, ${formatCents(restCents)}: ${rest.map((c) => c.companyName).join(", ")}`}
            data-tip={rest
              .map(
                (c) => `${c.companyName} · ${formatCents(c.revenue12mCents)}`,
              )
              .join("\n")}
          >
            <span aria-hidden="true" className="risk-revenue-label">
              <span className="risk-revenue-name">+{rest.length}</span>
            </span>
          </div>
        ) : null}
      </div>
      <div className="text-ink-muted text-caption mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="risk-revenue-segment risk-revenue-key"
            data-state="high"
          />
          Risco alto, sem contato
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="risk-revenue-segment risk-revenue-key"
            data-state="medium"
          />
          Risco médio, sem contato
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="risk-revenue-segment risk-revenue-key"
            data-state="contacted"
          />
          Contato registrado
        </span>
        <span>
          Os maiores clientes aparecem em blocos; a largura é o faturamento em
          12 meses.
        </span>
      </div>
    </Card>
  );
}
