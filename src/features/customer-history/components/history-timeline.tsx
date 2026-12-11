import { useRef, useState } from "react";
import type { FocusEvent, MouseEvent } from "react";

import { formatCivilDate, formatCivilDayMonth } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";

import type { Boleto, CustomerHistory } from "../lib/history";
import {
  bucketIndex,
  buildMonthBuckets,
  compactCents,
  datePercent,
} from "../lib/timeline-layout";

const PURCHASE_H = 120;
const PURCHASE_MAX_STEM = 96;
const BOLETO_H = 96;
const PURCHASE_TOP = 26;
const BOLETO_TITLE_TOP = PURCHASE_TOP + PURCHASE_H + 24;
const BOLETO_TOP = BOLETO_TITLE_TOP + 28;
const AXIS_TOP = BOLETO_TOP + BOLETO_H + 8;
const TOTAL_H = AXIS_TOP + 26;

const boletoLabel = {
  onTime: "pago em dia",
  late: "pago com atraso",
  overdue: "vencido",
  open: "a vencer",
} as const;
const boletoClass = {
  onTime: "bg-ok border-ok",
  late: "bg-warn border-warn",
  overdue: "bg-bad border-bad",
  open: "bg-transparent border-prata-forte",
} as const;

type Tip = { x: number; y: number; text: string };

export function HistoryTimeline({ history }: { history: CustomerHistory }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const { asOf, windowStart, purchases, boletos } = history;

  const maxPurchase = Math.max(1, ...purchases.map(({ cents }) => cents));
  const biggest = purchases.reduce<(typeof purchases)[number] | null>(
    (best, item) => (best === null || item.cents > best.cents ? item : best),
    null,
  );
  const buckets = buildMonthBuckets(windowStart, asOf);
  const columns: Boleto[][] = buckets.map(() => []);
  for (const boleto of boletos) {
    columns[bucketIndex(buckets, boleto.dueOn)].push(boleto);
  }
  const maxStack = Math.max(1, ...columns.map((column) => column.length));
  const blockH = Math.max(6, Math.min(14, Math.floor(BOLETO_H / maxStack)));

  const show = (
    event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>,
    text: string,
  ) => {
    const box = frame.current;
    if (!box) return;
    const outer = box.getBoundingClientRect();
    const target = event.currentTarget.getBoundingClientRect();
    const x = target.left - outer.left + target.width / 2;
    setTip({
      x: Math.min(outer.width - 90, Math.max(90, x)),
      y: target.top - outer.top - 8,
      text,
    });
  };
  const bind = (text: string, label: string) => ({
    "aria-label": label,
    onMouseEnter: (event: MouseEvent<HTMLElement>) => show(event, text),
    onMouseLeave: () => setTip(null),
    onFocus: (event: FocusEvent<HTMLElement>) => show(event, text),
    onBlur: () => setTip(null),
  });

  return (
    <Card title="Doze meses de compras e boletos">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        {history.lastPurchaseOn && history.daysSincePurchase !== null ? (
          <span className="border-line bg-surface-alt rounded-full border px-3 py-1 text-sm font-semibold">
            {`${history.daysSincePurchase} ${history.daysSincePurchase === 1 ? "dia sem comprar" : "dias sem comprar"} · última compra ${formatCivilDayMonth(history.lastPurchaseOn)}`}
          </span>
        ) : (
          <span className="border-line bg-surface-alt rounded-full border px-3 py-1 text-sm font-semibold">
            Nenhuma compra nos últimos 12 meses
          </span>
        )}
        <span className="text-ink-muted text-sm">
          {`${purchases.length} ${purchases.length === 1 ? "compra" : "compras"}`}
          {biggest
            ? ` · maior compra ${formatCents(biggest.cents)} em ${formatCivilDayMonth(biggest.date)}`
            : ""}
        </span>
      </div>
      <div className="overflow-x-auto">
        <div
          ref={frame}
          role="group"
          aria-label="Linha do tempo de compras e boletos dos últimos doze meses"
          className="relative min-w-[560px]"
          style={{ height: TOTAL_H }}
        >
          <div className="absolute inset-y-0 right-9 left-16">
            {buckets.map((bucket) => (
              <div
                key={`grid-${bucket.from}`}
                aria-hidden="true"
                className="border-line/40 pointer-events-none absolute border-l"
                style={{
                  left: `${bucket.leftPct}%`,
                  top: PURCHASE_TOP,
                  height: AXIS_TOP - PURCHASE_TOP - 4,
                }}
              />
            ))}
            <p
              className="text-ink-muted absolute left-0 text-xs font-bold tracking-wider uppercase"
              style={{ top: 0 }}
            >
              Compras
            </p>
            <p
              className="text-ink-muted absolute left-0 text-xs font-bold tracking-wider uppercase"
              style={{ top: BOLETO_TITLE_TOP }}
            >
              Boletos por vencimento
            </p>

            <div
              className="absolute inset-x-0"
              style={{ top: PURCHASE_TOP, height: PURCHASE_H }}
            >
              <div className="border-line absolute inset-x-0 bottom-0 border-b-2" />
              <div
                className="border-line absolute inset-x-0 border-t border-dashed"
                style={{ bottom: PURCHASE_MAX_STEM }}
              />
              {purchases.length === 0 ? (
                <p className="text-ink-muted absolute inset-x-0 top-1/3 text-center text-sm">
                  Sem compras no período
                </p>
              ) : null}
              {purchases.map((purchase) => {
                const lin = purchase.cents / maxPurchase;
                const stem = Math.max(4, lin * PURCHASE_MAX_STEM);
                const size = 10 + 14 * Math.sqrt(lin);
                const left = `${datePercent(windowStart, asOf, purchase.date)}%`;
                const text = `${formatCivilDate(purchase.date)} · ${formatCents(purchase.cents)}`;
                return (
                  <div key={purchase.date}>
                    <div
                      aria-hidden="true"
                      className="bg-azul absolute bottom-0 w-0.5 -translate-x-1/2 rounded-full opacity-35"
                      style={{ left, height: stem }}
                    />
                    <button
                      type="button"
                      {...bind(text, `Compra em ${text}`)}
                      className="bg-azul focus-visible:outline-ink absolute -translate-x-1/2 cursor-default rounded-full shadow-[0_0_0_2px_var(--surface-raised),0_0_14px_color-mix(in_srgb,var(--azul)_45%,transparent)] outline-offset-2 transition-[transform,box-shadow] duration-150 ease-out hover:scale-125 hover:shadow-[0_0_0_2px_var(--surface-raised),0_0_22px_color-mix(in_srgb,var(--azul)_70%,transparent)] focus-visible:outline-2"
                      style={{
                        backgroundImage:
                          "radial-gradient(circle at 35% 30%, color-mix(in srgb, white 35%, transparent), transparent 60%)",
                        left,
                        bottom: stem - size / 2,
                        width: size,
                        height: size,
                      }}
                    />
                  </div>
                );
              })}
            </div>

            <div
              className="absolute inset-x-0"
              style={{ top: BOLETO_TOP, height: BOLETO_H }}
            >
              <div className="border-line absolute inset-x-0 bottom-0 border-b-2" />
              <div className="border-line absolute inset-x-0 top-0 border-t border-dashed" />
              {buckets.map((bucket, index) => (
                <div
                  key={bucket.from}
                  className="absolute bottom-0 flex justify-center"
                  style={{
                    left: `${bucket.leftPct}%`,
                    width: `${bucket.widthPct}%`,
                  }}
                >
                  <div
                    className="flex flex-col-reverse gap-px"
                    style={{ width: "min(70%, 26px)" }}
                  >
                    {columns[index].map((boleto) => {
                      const date = formatCivilDate(boleto.dueOn);
                      return (
                        <button
                          key={boleto.number}
                          type="button"
                          {...bind(
                            date,
                            `Boleto ${boleto.number}, vencimento ${date}: ${formatCents(boleto.cents)}, ${boletoLabel[boleto.state]}`,
                          )}
                          className={`${boletoClass[boleto.state]} focus-visible:outline-ink w-full cursor-default rounded-[3px] border-2 outline-offset-1 transition-[filter,transform] duration-150 ease-out last:rounded-t-[6px] hover:brightness-125 focus-visible:outline-2`}
                          style={{ height: blockH - 1 }}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div
              className="absolute inset-x-0"
              style={{ top: AXIS_TOP, height: 22 }}
            >
              {buckets.map((bucket) =>
                bucket.widthPct >= 4 ? (
                  <span
                    key={bucket.from}
                    className="text-ink-muted absolute -translate-x-1/2 text-sm"
                    style={{
                      left: `${bucket.leftPct + bucket.widthPct / 2}%`,
                    }}
                  >
                    {bucket.label}
                  </span>
                ) : null,
              )}
            </div>

            <div
              aria-hidden="true"
              className="border-ink-muted pointer-events-none absolute right-0 border-l border-dashed"
              style={{ top: 18, height: BOLETO_TOP + BOLETO_H - 18 }}
            />
            <span
              aria-hidden="true"
              className="bg-ink text-surface pointer-events-none absolute right-0 translate-x-1/2 rounded-full px-2.5 py-0.5 text-sm leading-5 font-bold"
              style={{ top: -2 }}
            >
              hoje
            </span>
          </div>

          <div
            aria-hidden="true"
            className="text-ink-muted absolute left-0 w-14 text-right text-xs leading-none whitespace-nowrap"
          >
            <span
              className="absolute right-0"
              style={{
                top: PURCHASE_TOP - 6 + (PURCHASE_H - PURCHASE_MAX_STEM),
              }}
            >
              {compactCents(maxPurchase)}
            </span>
            <span
              className="absolute right-0"
              style={{ top: PURCHASE_TOP + PURCHASE_H - 6 }}
            >
              R$ 0
            </span>
            <span className="absolute right-0" style={{ top: BOLETO_TOP - 6 }}>
              {`${maxStack} ${maxStack === 1 ? "título" : "títulos"}`}
            </span>
            <span
              className="absolute right-0"
              style={{ top: BOLETO_TOP + BOLETO_H - 6 }}
            >
              0
            </span>
          </div>

          {tip ? (
            <div
              role="status"
              className="border-line bg-surface-raised shadow-card pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border px-3 py-1.5 text-sm font-semibold whitespace-nowrap"
              style={{ left: tip.x, top: tip.y }}
            >
              {tip.text}
            </div>
          ) : null}
        </div>
      </div>
      <ul className="text-ink border-line mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t pt-4 text-sm">
        <Legend
          swatch="bg-azul size-3.5 rounded-full"
          label="Compra (tamanho = valor)"
        />
        <Legend
          swatch="bg-ok border-ok size-3.5 rounded-[3px] border-2"
          label="Pago em dia"
        />
        <Legend
          swatch="bg-warn border-warn size-3.5 rounded-[3px] border-2"
          label="Pago com atraso"
        />
        <Legend
          swatch="bg-bad border-bad size-3.5 rounded-[3px] border-2"
          label="Vencido"
        />
        <Legend
          swatch="border-prata-forte size-3.5 rounded-[3px] border-2"
          label="A vencer"
        />
      </ul>
      <div className="sr-only">
        <table>
          <caption>Compras e boletos dos últimos doze meses</caption>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Data</th>
              <th>Valor</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {purchases.map((purchase) => (
              <tr key={`p-${purchase.date}`}>
                <td>Compra</td>
                <td>{formatCivilDate(purchase.date)}</td>
                <td>{formatCents(purchase.cents)}</td>
                <td />
              </tr>
            ))}
            {boletos.map((boleto) => (
              <tr key={`b-${boleto.number}`}>
                <td>{`Boleto ${boleto.number}`}</td>
                <td>{formatCivilDate(boleto.dueOn)}</td>
                <td>{formatCents(boleto.cents)}</td>
                <td>{boletoLabel[boleto.state]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={`${swatch} inline-block shrink-0`} />
      {label}
    </li>
  );
}
