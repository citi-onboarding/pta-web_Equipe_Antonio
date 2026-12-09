import { Link } from "react-router-dom";

import { SituationChip } from "@/features/contracts/components/situation-chip";
import {
  ErrorState,
  LoadingState,
} from "@/features/sales-dashboard/components/data-states";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";

import { handledCount, shownOfTotal, signalSentence } from "./agenda";
import type { AgendaMatter, AgendaSignal } from "./agenda";
import type { DashboardAgenda } from "./use-dashboard-agenda";

/** Matters the card shows before `Ver tudo`; the window shows them all. */
const CARD_MATTERS = 2;

export type MatterWithSeller = AgendaMatter & { seller: string };

function SignalChip({ signal }: { signal: AgendaSignal }) {
  switch (signal.kind) {
    case "contract":
      return (
        <SituationChip
          situation={signal.situation}
          noticeDeadline={signal.noticeDeadline}
        />
      );
    case "overdue":
      return <StatusChip tone="bad" label="Em atraso" />;
    case "queue":
      return (
        <StatusChip tone="warn" icon="clock" label="Na fila do financeiro" />
      );
  }
}

function MatterSummary({
  matter,
  handled,
}: {
  matter: AgendaMatter;
  handled: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {matter.signals.map((signal) => (
          <SignalChip key={signal.kind} signal={signal} />
        ))}
        {matter.signals.length >= 2 ? (
          <span className="text-ink-muted text-sm">
            {`${matter.signals.length} sinais ligados`}
          </span>
        ) : null}
        {handled ? <StatusChip tone="ok" label="Tratado" /> : null}
      </div>
      <p className="min-w-0 break-words">
        <span className="font-display text-ink text-base font-bold">
          {matter.companyName}
        </span>
        {matter.seller ? (
          <span className="text-ink-muted text-sm">{` · ${matter.seller}`}</span>
        ) : null}
      </p>
      {matter.signals.map((signal) => {
        const { text, detail } = signalSentence(signal);
        return (
          <div key={signal.kind} className="flex flex-col gap-1">
            <p className="tabular-nums">{text}</p>
            {detail ? (
              <p className="text-ink-muted text-sm tabular-nums">{detail}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function Progress({
  handled,
  shown,
  total,
}: {
  handled: number;
  shown: number;
  total: number;
}) {
  const beyond = shownOfTotal(shown, total);
  return (
    <div className="flex flex-col gap-2">
      {beyond ? (
        <p className="text-ink-muted text-sm tabular-nums">{beyond}</p>
      ) : null}
      <p className="text-ink-muted text-sm tabular-nums">
        {handledCount(handled, shown)}
      </p>
      <div aria-hidden="true" className="bg-line h-1 rounded-full">
        <div
          className="bg-azul h-full rounded-full"
          style={{ width: `${shown === 0 ? 0 : (handled / shown) * 100}%` }}
        />
      </div>
    </div>
  );
}

function countHandled(agenda: Extract<DashboardAgenda, { status: "ready" }>) {
  return agenda.matters.filter((matter) =>
    agenda.handled.has(matter.customerCode),
  ).length;
}

/** Loading, failure or no matters; the same in the card and the window. */
function AgendaState({ agenda }: { agenda: DashboardAgenda }) {
  if (agenda.status === "loading") return <LoadingState />;
  if (agenda.status === "failed")
    return (
      <ErrorState
        onRetry={agenda.retry}
        message="Não foi possível montar as pautas."
        retryLabel="Tentar de novo"
      />
    );
  return <p>Nenhum assunto pede a sua atenção agora.</p>;
}

/** The card: the count and the first matters, without controls. */
export function AgendaCardContent({
  agenda,
  onSeeAll,
}: {
  agenda: DashboardAgenda;
  onSeeAll: () => void;
}) {
  if (agenda.status !== "ready" || agenda.matters.length === 0)
    return <AgendaState agenda={agenda} />;
  const shown = agenda.matters.slice(0, CARD_MATTERS);
  return (
    <div className="flex flex-col gap-4">
      <Progress
        handled={countHandled(agenda)}
        shown={agenda.matters.length}
        total={agenda.total}
      />
      <ul
        aria-label="Pautas da semana"
        className={`flex flex-col gap-3 ${
          agenda.matters.length > CARD_MATTERS ? "ui-fade-cut" : ""
        }`}
      >
        {shown.map((matter) => (
          <li
            key={matter.customerCode}
            className="border-line bg-surface rounded-md border p-4"
          >
            <MatterSummary
              matter={matter}
              handled={agenda.handled.has(matter.customerCode)}
            />
          </li>
        ))}
      </ul>
      <div className="flex justify-center">
        <Button size="sm" className="rounded-full" onClick={onSeeAll}>
          Ver tudo
        </Button>
      </div>
    </div>
  );
}

/**
 * The window: every matter with `Falar com`, `Já tratei` and `Ver ficha`.
 * `Ver ficha` appears only when the record reads the same kind of data as
 * the dashboard, so a sample code never reaches the real API, or the reverse.
 */
export function AgendaWindowContent({
  agenda,
  onTalk,
  recordLinks,
}: {
  agenda: DashboardAgenda;
  onTalk: (matter: MatterWithSeller) => void;
  recordLinks: boolean;
}) {
  if (agenda.status !== "ready" || agenda.matters.length === 0)
    return <AgendaState agenda={agenda} />;
  return (
    <div className="flex flex-col gap-4">
      <Progress
        handled={countHandled(agenda)}
        shown={agenda.matters.length}
        total={agenda.total}
      />
      <ul aria-label="Pautas da semana" className="flex flex-col gap-3">
        {agenda.matters.map((matter) => {
          const handled = agenda.handled.has(matter.customerCode);
          const { seller } = matter;
          return (
            <li
              key={matter.customerCode}
              className="border-line bg-surface flex flex-col gap-4 rounded-md border p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <MatterSummary matter={matter} handled={handled} />
              <div className="flex shrink-0 flex-col gap-2 sm:w-48">
                {seller ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onTalk({ ...matter, seller })}
                  >
                    {`Falar com ${seller}`}{" "}
                    <span className="sr-only">{`sobre ${matter.companyName}`}</span>
                  </Button>
                ) : null}
                <Button
                  variant={handled ? "success" : "secondary"}
                  size="sm"
                  aria-pressed={handled}
                  aria-label={`Já tratei: ${matter.companyName}`}
                  onClick={() => agenda.toggleHandled(matter.customerCode)}
                >
                  {handled ? <Icon name="check" /> : null}
                  Já tratei
                </Button>
                {recordLinks ? (
                  <Link
                    to={`/clientes/${encodeURIComponent(matter.customerCode)}`}
                    className="text-azul hover:text-azul-hover min-h-9 self-center py-2 text-sm font-semibold underline underline-offset-4"
                  >
                    Ver ficha{" "}
                    <span className="sr-only">{`de ${matter.companyName}`}</span>
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
