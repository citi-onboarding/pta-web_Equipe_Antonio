import type { Contract } from "@/features/contracts/types/contracts";
import type { FinanceQueueOrder } from "@/features/orders/types/finance";
import type { OverdueCustomer } from "@/features/sales-dashboard/types/sales-dashboard";
import { formatCivilDate } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { formatRecifeDayMonth, parseAbsolute } from "@/shared/lib/datetime";

/** The weekly matters shown at most (`Pautas da semana`). */
export const AGENDA_LIMIT = 5;

export type ContractSignal = {
  kind: "contract";
  situation: "notice_overdue" | "notify_by";
  number: string;
  noticeDeadline: CivilDate;
  endsOn: CivilDate;
};

export type OverdueSignal = {
  kind: "overdue";
  overdueCents: number;
  maxDaysOverdue: number;
  receivableCount: number;
};

export type QueueSignal = {
  kind: "queue";
  orderCount: number;
  /** The single order's total; absent when several orders wait. */
  totalCents?: number;
  oldestForwardedAt: number;
};

export type AgendaSignal = ContractSignal | OverdueSignal | QueueSignal;

/** One customer that needs the reader this week, with every signal about it. */
export type AgendaMatter = {
  customerCode: string;
  companyName: string;
  /** As the API copies it from the ERP; absent when no list names it. */
  seller?: string;
  signals: AgendaSignal[];
};

export type AgendaSources = {
  /** The manager's contracts; finance never has them. */
  contracts?: readonly Contract[];
  overdue?: readonly OverdueCustomer[];
  /** The finance queue; only finance's matters use it. */
  queue?: readonly FinanceQueueOrder[];
};

type Draft = {
  customerCode: string;
  companyName: string;
  seller?: string;
  contract?: ContractSignal;
  overdue?: OverdueSignal;
  queue?: QueueSignal;
};

/** A passed deadline before a near one, then the earlier deadline. */
function moreUrgentContract(a: ContractSignal, b: ContractSignal) {
  if (a.situation !== b.situation)
    return a.situation === "notice_overdue" ? a : b;
  return b.noticeDeadline < a.noticeDeadline ? b : a;
}

function signalsOf(draft: Draft): AgendaSignal[] {
  return [draft.contract, draft.overdue, draft.queue].filter(
    (signal): signal is AgendaSignal => signal !== undefined,
  );
}

/**
 * 0 passed deadline, 1 two signals, 2 near deadline, 3 waiting orders,
 * 4 overdue. Only finance has waiting orders, and they come before plain
 * overdue customers so a long overdue list never hides the queue; finance
 * has no contracts, so its order is two signals, queue, overdue.
 */
function group(draft: Draft): number {
  if (draft.contract?.situation === "notice_overdue") return 0;
  if (signalsOf(draft).length >= 2) return 1;
  if (draft.contract) return 2;
  if (draft.queue) return 3;
  return 4;
}

function compareDrafts(a: Draft, b: Draft): number {
  return (
    group(a) - group(b) ||
    (b.overdue?.maxDaysOverdue ?? -1) - (a.overdue?.maxDaysOverdue ?? -1) ||
    (a.contract?.noticeDeadline ?? "9999-12-31").localeCompare(
      b.contract?.noticeDeadline ?? "9999-12-31",
    ) ||
    (a.queue?.oldestForwardedAt ?? Infinity) -
      (b.queue?.oldestForwardedAt ?? Infinity) ||
    a.companyName.localeCompare(b.companyName, "pt-BR") ||
    a.customerCode.localeCompare(b.customerCode)
  );
}

/**
 * Every weekly matter: contracts whose notice deadline passed or is near,
 * overdue customers and waiting orders, one matter per customer code,
 * ordered by urgency. Only the lists given take part. The count of matters
 * is this list's length; the dashboard shows its first five.
 */
export function rankAgenda(sources: AgendaSources): AgendaMatter[] {
  const drafts = new Map<string, Draft>();
  const draftOf = (code: string, companyName: string) => {
    let draft = drafts.get(code);
    if (!draft) {
      draft = { customerCode: code, companyName };
      drafts.set(code, draft);
    }
    return draft;
  };

  for (const contract of sources.contracts ?? []) {
    if (
      contract.situation !== "notice_overdue" &&
      contract.situation !== "notify_by"
    )
      continue;
    const draft = draftOf(
      contract.customer.code,
      contract.customer.companyName,
    );
    const signal: ContractSignal = {
      kind: "contract",
      situation: contract.situation,
      number: contract.number,
      noticeDeadline: contract.noticeDeadline,
      endsOn: contract.endsOn,
    };
    draft.contract = draft.contract
      ? moreUrgentContract(draft.contract, signal)
      : signal;
  }

  for (const customer of sources.overdue ?? []) {
    const draft = draftOf(customer.customerCode, customer.companyName);
    draft.companyName = customer.companyName;
    draft.seller = customer.seller;
    draft.overdue = {
      kind: "overdue",
      overdueCents: customer.overdueCents,
      maxDaysOverdue: customer.maxDaysOverdue,
      receivableCount: customer.receivables.length,
    };
  }

  for (const order of sources.queue ?? []) {
    const draft = draftOf(order.customer.code, order.customer.companyName);
    draft.seller ??= order.seller;
    const forwardedAt = parseAbsolute(order.forwardedAt);
    const previous = draft.queue;
    draft.queue = previous
      ? {
          kind: "queue",
          orderCount: previous.orderCount + 1,
          oldestForwardedAt: Math.min(previous.oldestForwardedAt, forwardedAt),
        }
      : {
          kind: "queue",
          orderCount: 1,
          totalCents: order.totalCents,
          oldestForwardedAt: forwardedAt,
        };
  }

  return [...drafts.values()].sort(compareDrafts).map((draft) => ({
    customerCode: draft.customerCode,
    companyName: draft.companyName,
    ...(draft.seller ? { seller: draft.seller } : {}),
    signals: signalsOf(draft),
  }));
}

/** The five most urgent matters, the ones the dashboard shows. */
export function buildAgenda(sources: AgendaSources): AgendaMatter[] {
  return rankAgenda(sources).slice(0, AGENDA_LIMIT);
}

function days(count: number) {
  return count === 1 ? "1 dia" : `${count} dias`;
}

/** The sentence of one signal, and its quieter detail line when it has one. */
export function signalSentence(signal: AgendaSignal): {
  text: string;
  detail?: string;
} {
  switch (signal.kind) {
    case "contract":
      return {
        text: `O prazo para avisar sobre a renovação ${
          signal.situation === "notice_overdue" ? "venceu" : "vence"
        } em ${formatCivilDate(signal.noticeDeadline)}. O contrato ${
          signal.number
        } termina em ${formatCivilDate(signal.endsOn)}.`,
      };
    case "overdue":
      return {
        text: `Tem ${formatCents(signal.overdueCents)} vencidos; o título mais antigo venceu há ${days(
          signal.maxDaysOverdue,
        )}.`,
        detail:
          signal.receivableCount === 1
            ? "1 título vencido"
            : `${signal.receivableCount} títulos vencidos`,
      };
    case "queue":
      return {
        text:
          signal.orderCount === 1 && signal.totalCents !== undefined
            ? `Um pedido de ${formatCents(signal.totalCents)} espera a decisão do financeiro desde ${formatRecifeDayMonth(
                signal.oldestForwardedAt,
              )}.`
            : `${signal.orderCount} pedidos esperam a decisão do financeiro; o mais antigo desde ${formatRecifeDayMonth(
                signal.oldestForwardedAt,
              )}.`,
      };
  }
}

/** What the message to the seller is about, without amounts or numbers. */
function subjectOf(signal: AgendaSignal): string {
  switch (signal.kind) {
    case "contract":
      return signal.situation === "notice_overdue"
        ? "o prazo para avisar sobre a renovação do contrato venceu"
        : "o prazo para avisar sobre a renovação do contrato está perto de vencer";
    case "overdue":
      return "há pagamentos em atraso";
    case "queue":
      return signal.orderCount === 1
        ? "há um pedido esperando a decisão do financeiro"
        : "há pedidos esperando a decisão do financeiro";
  }
}

function joinWithE(parts: string[]) {
  return parts.length <= 1
    ? parts.join("")
    : `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}`;
}

/**
 * The first text of `Falar com`. It travels in the address of an external
 * service, so it names only the company and the subject: no CNPJ, amount,
 * contract or receivable number.
 */
export function talkMessage(matter: AgendaMatter & { seller: string }): string {
  return `${matter.seller}, sobre o cliente ${matter.companyName}: ${joinWithE(
    matter.signals.map(subjectOf),
  )}. Consegue falar com eles esta semana e me contar como foi?`;
}

/** The WhatsApp address for a text, with no recipient. */
export function whatsAppLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text.toWellFormed())}`;
}

/** `3 assuntos pedem a sua atenção.`; nothing for zero. */
export function openMattersSubtitle(open: number): string | undefined {
  if (open <= 0) return undefined;
  return open === 1
    ? "1 assunto pede a sua atenção."
    : `${open} assuntos pedem a sua atenção.`;
}

/** `Os 5 mais urgentes de 31 assuntos.`; nothing when every one is shown. */
export function shownOfTotal(shown: number, total: number): string | undefined {
  return total > shown
    ? `Os ${shown} mais urgentes de ${total} assuntos.`
    : undefined;
}

/** `2 de 5 tratados`. */
export function handledCount(handled: number, total: number): string {
  return `${handled} de ${total} ${total === 1 ? "tratado" : "tratados"}`;
}
