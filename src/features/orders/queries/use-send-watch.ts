import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { countRefusals } from "../lib/order-refusals";
import {
  forgetRememberedSend,
  markRememberedSending,
  type RememberedSend,
} from "../lib/send-memory";
import type { OrderDetail } from "../types/order";
import type { OrderSubmission } from "./use-order-submission";

type Verdict = "follow" | "saw-sending" | "settled";

/** The follow-up whose time ran out, with the reads made until then. */
type Expired = { since: number; reads: number | undefined };

/** What a read made since the follow-up started says about the send. */
function judge({ notes }: RememberedSend, order: OrderDetail): Verdict {
  if (order.status === "SENDING")
    return notes.sawSending ? "follow" : "saw-sending";
  if (notes.sawSending) return "settled";
  const { before } = notes;
  let unmoved: boolean;
  if (!before)
    // After a reload the tab knows only when the send started: a draft, or
    // an order in "Erro de envio" waiting for a retry, may still be the one
    // the server is checking, so it is followed until the time runs out.
    unmoved = order.status === "DRAFT" || order.status === "SEND_ERROR";
  else if (notes.answered)
    // After "already being sent", a draft that has not moved yet may still
    // be the send the server holds.
    unmoved =
      order.status === "DRAFT" && countRefusals(order) <= before.refusals;
  // Before any answer, an order still as it was at the activation may be one
  // the server is still checking.
  else
    unmoved =
      order.status === before.status && order.history.length <= before.history;
  return unmoved ? "follow" : "settled";
}

/**
 * Follows the send remembered in the tab, for a limited time, believing it
 * over a read that still shows a draft. The tab remembers each activation and
 * each answer that the order was already being sent, so the follow-up goes on
 * after leaving or reloading the page. It only reads and forgets: it never
 * sends.
 */
export function useSendWatch(
  id: string,
  {
    remembered,
    sending,
    countReads,
  }: Pick<OrderSubmission, "remembered" | "sending" | "countReads">,
  /** The order this page read, and when that read answered. */
  read: { order: OrderDetail | undefined; at: number },
  limitMs: number,
) {
  const cache = useQueryClient();
  // While this page waits for the answer, the request says it all.
  const send = sending ? null : remembered;
  const since = send?.since ?? null;
  // Only a read that answered since the follow-up started says anything.
  const verdict: Verdict =
    send && read.order && read.at >= send.since
      ? judge(send, read.order)
      : "follow";

  useEffect(() => {
    if (since === null || verdict === "follow") return;
    if (verdict === "settled") forgetRememberedSend(id, since);
    else markRememberedSending(cache, id, since);
  }, [cache, id, since, verdict]);

  const [expired, setExpired] = useState<Expired | null>(null);
  if (expired && remembered && remembered.since !== expired.since)
    setExpired(null);
  useEffect(() => {
    if (since === null) return;
    // Never longer than the whole wait from now, whatever the device clock did.
    const left = Math.min(limitMs, since + limitMs - Date.now());
    // Over before this page saw it: the fresh read alone decides.
    if (left <= 0) {
      forgetRememberedSend(id, since);
      return;
    }
    const timer = setTimeout(() => {
      setExpired({ since, reads: countReads() });
      forgetRememberedSend(id, since);
    }, left);
    return () => clearTimeout(timer);
  }, [id, since, limitMs, countReads]);

  return {
    following: send !== null && verdict !== "settled",
    /** Set once the time ran out, with the reads made until then. */
    expired: expired ? { reads: expired.reads } : null,
  };
}
