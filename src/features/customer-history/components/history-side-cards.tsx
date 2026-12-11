import { useState } from "react";

import { formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { recifeDate, parseAbsolute } from "@/shared/lib/datetime";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { Modal } from "@/shared/ui/modal";
import {
  labelClass,
  primaryLinkClass,
  textAreaClass,
} from "@/app/dashboard/message-windows";
import {
  firstName,
  sellerMessage,
  whatsAppWebLink,
} from "../lib/history-actions";
import type { ChurnRiskCustomer } from "@/features/churn-risk/types/churn-risk";
import type { CustomerRecordFull } from "@/features/customer-lookup/types/customer-lookup";

const RING_R = 54;
const RING_STROKE = 14;
/** Round caps stick out by half the stroke on each end, in pathLength units. */
const CAP = (RING_STROKE / 2 / (2 * Math.PI * RING_R)) * 100;
/** Visible gap between two neighbouring segments, in pathLength units. */
const GAP = 1.4;
/** Smallest slot a non-zero segment takes, so a tiny one is still visible. */
const MIN_SLOT = 6;

function percentLabel(value: number) {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

/** Shares of the ring: each non-zero part keeps at least MIN_SLOT. */
function ringSlots(cents: number[], whole: number) {
  const raw = cents.map((value) => (value / whole) * 100);
  const used = raw.reduce((total, value) => total + value, 0);
  const scale = used > 0 && used < 100 ? 100 / used : 1;
  const slots = raw.map((value) =>
    value > 0 ? Math.max(MIN_SLOT, value * scale) : 0,
  );
  const excess = slots.reduce((total, value) => total + value, 0) - 100;
  if (excess > 0) {
    const largest = slots.indexOf(Math.max(...slots));
    slots[largest] = Math.max(MIN_SLOT, slots[largest]! - excess);
  }
  return slots;
}

export function HistoryCreditCard({
  customer,
}: {
  customer: CustomerRecordFull;
}) {
  const parts = [
    {
      key: "overdue",
      label: "Vencido",
      cents: customer.overdueCents,
      stroke: "var(--bad)",
      dot: "bg-bad",
    },
    {
      key: "open",
      label: "A vencer",
      cents: customer.openCents,
      stroke: "var(--warn)",
      dot: "bg-warn",
    },
    {
      key: "available",
      label: "Disponível",
      cents: Math.max(0, customer.availableCents),
      stroke: "var(--energia)",
      dot: "bg-energia",
    },
  ];
  const sum = parts.reduce((total, { cents }) => total + cents, 0);
  const whole = Math.max(customer.creditLimitCents, sum, 1);
  const slots = ringSlots(
    parts.map(({ cents }) => cents),
    whole,
  );
  const several = slots.filter((slot) => slot > 0).length > 1;
  let start = 0;
  const arcs = parts.flatMap((part, index) => {
    const slot = slots[index]!;
    if (slot === 0) return [];
    const arc = several
      ? {
          ...part,
          length: Math.max(0.01, slot - GAP - 2 * CAP),
          from: start + GAP / 2 + CAP,
        }
      : { ...part, length: 100, from: 0 };
    start += slot;
    return [arc];
  });
  const freePercent = Math.round(
    (Math.max(0, customer.availableCents) / whole) * 100,
  );
  return (
    <Card title="Crédito">
      <div className="flex flex-col items-center">
        <div className="relative size-[150px]">
          <svg
            viewBox="0 0 150 150"
            className="size-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={75}
              cy={75}
              r={RING_R}
              fill="none"
              strokeWidth={RING_STROKE}
              className="stroke-line"
              opacity={0.55}
            />
            {arcs.map((arc) => (
              <circle
                key={arc.key}
                cx={75}
                cy={75}
                r={RING_R}
                fill="none"
                pathLength={100}
                strokeWidth={RING_STROKE}
                strokeLinecap={several ? "round" : "butt"}
                stroke={arc.stroke}
                strokeDasharray={`${arc.length} ${200 - arc.length}`}
                strokeDashoffset={-arc.from}
                className="credit-ring-arc"
                style={
                  arc.key === "available"
                    ? {
                        filter:
                          "drop-shadow(0 0 5px color-mix(in srgb, var(--energia) 65%, transparent))",
                      }
                    : undefined
                }
              />
            ))}
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center">
            <p className="font-display text-ink text-3xl leading-none font-extrabold tabular-nums">
              {freePercent}%
            </p>
            <p className="text-ink-muted text-caption mt-1">livre</p>
          </div>
        </div>
        <p className="text-ink-muted text-caption mt-3">Limite disponível</p>
        <p className="credit-available-figure font-display text-figure leading-tight font-extrabold tabular-nums">
          {formatCents(customer.availableCents)}
        </p>
        <p className="text-ink-muted text-caption">
          de {formatCents(customer.creditLimitCents)} de limite
        </p>
      </div>
      <dl className="mt-4 grid gap-1.5">
        {parts.map(({ key, label, cents, dot }) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`${dot} inline-block size-2.5 rounded-full`}
              />
              {label}
              <span className="text-ink-muted text-caption tabular-nums">
                {percentLabel((cents / whole) * 100)}
              </span>
            </dt>
            <dd className="font-semibold tabular-nums">{formatCents(cents)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-ink-muted text-caption mt-3">
        Disponível = limite − títulos em aberto e vencidos.
      </p>
    </Card>
  );
}

export function HistorySellerCard({
  seller,
  company,
  daysSincePurchase,
  overdueCents,
  overdueCount,
  contactedAt,
  canMark,
  marking,
  failed,
  onMark,
}: {
  seller: string;
  company: string;
  daysSincePurchase: number | null;
  overdueCents: number;
  overdueCount: number;
  /** Null: no contact is recorded. Undefined: the contact is not tracked. */
  contactedAt: string | null | undefined;
  canMark: boolean;
  marking: boolean;
  failed: boolean;
  onMark: () => void;
}) {
  const [talking, setTalking] = useState(false);
  if (seller.trim() === "") return null;
  const first = firstName(seller);
  const contacted = contactedAt
    ? formatCivilDate(recifeDate(parseAbsolute(contactedAt)))
    : null;
  return (
    <Card title="Responsável pela carteira">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="bg-azul-bg text-azul font-display grid size-11 shrink-0 place-items-center rounded-full text-lg font-bold"
        >
          {first.charAt(0).toUpperCase()}
        </span>
        <p className="font-semibold break-words">{seller}</p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        className="mt-4 w-full"
        onClick={() => setTalking(true)}
      >
        <Icon name="send" />
        {`Falar com ${first}`}
      </Button>
      <Modal
        title={`Falar com ${first}`}
        open={talking}
        onClose={() => setTalking(false)}
      >
        <TalkWindow
          message={sellerMessage({
            seller,
            company,
            daysSincePurchase,
            overdueCents,
            overdueCount,
          })}
          onCancel={() => setTalking(false)}
        />
      </Modal>
      {contactedAt !== undefined ? (
        <div className="mt-4 grid gap-1.5">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-azul size-5"
              checked={contacted !== null}
              disabled={contacted !== null || marking || !canMark}
              onChange={onMark}
            />
            {`${first} já falou com o cliente`}
          </label>
          <p className="text-ink-muted text-caption">
            {contacted
              ? `Contato registrado em ${contacted}.`
              : "Nenhum contato registrado nesta semana."}
          </p>
          {failed ? (
            <p role="alert" className="text-bad text-caption">
              Não foi possível registrar o contato. Tente novamente.
            </p>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function TalkWindow({
  message,
  onCancel,
}: {
  message: string;
  onCancel: () => void;
}) {
  const [text, setText] = useState(message);
  const [result, setResult] = useState<"copied" | "failed" | undefined>();
  async function copy() {
    setResult(undefined);
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable.");
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="history-talk-text" className={labelClass}>
          Revise o texto antes de enviar
        </label>
        <textarea
          id="history-talk-text"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setResult(undefined);
          }}
          className={textAreaClass}
        />
        <p className="text-ink-muted text-sm">
          O portal não envia nada sozinho. O WhatsApp Web abre numa nova aba com
          este texto, sem destinatário: escolha a conversa lá.
        </p>
      </div>
      <p role="status" className="text-ok empty:hidden">
        {result === "copied" ? "Mensagem copiada." : ""}
      </p>
      <div role="alert" className="text-bad empty:hidden">
        {result === "failed"
          ? "Não foi possível copiar. Selecione o texto e copie manualmente."
          : ""}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="secondary" onClick={() => void copy()}>
          Copiar mensagem
        </Button>
        <a
          href={whatsAppWebLink(text)}
          target="_blank"
          rel="noopener noreferrer"
          className={primaryLinkClass}
        >
          Abrir WhatsApp Web{" "}
          <span className="sr-only">(abre numa nova aba)</span>
        </a>
      </div>
    </div>
  );
}

export function HistoryRiskCard({
  risk,
  scoredOn,
}: {
  risk: ChurnRiskCustomer;
  scoredOn: string;
}) {
  return (
    <Card title="Sobre o risco">
      <p className="font-semibold">
        {`Faixa: ${risk.band === "high" ? "alta" : "média"} · calculado em ${formatCivilDate(scoredOn)}`}
      </p>
      <p className="text-ink-muted mt-2">
        {risk.mainReason.replace(/\.$/, "")}.
      </p>
      <p className="border-line mt-3 border-t pt-3">
        Faturamento em 12 meses:{" "}
        <span className="font-semibold tabular-nums">
          {formatCents(risk.revenue12mCents)}
        </span>
      </p>
    </Card>
  );
}
