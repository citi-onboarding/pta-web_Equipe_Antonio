import { useEffect, useState } from "react";

import { countRefusals } from "../lib/order-refusals";
import type { OrderDetail } from "../types/order";
import type { OrderSubmission } from "./use-order-submission";

type Failure = Extract<OrderSubmission["outcome"], { kind: "failed" }>;

type Watch = {
  /** The answer that opened it; a new answer is a new watch. */
  of: Failure;
  sawSending: boolean;
  /** `reads` is the count when the time ran out. */
  over: null | "settled" | { reads: number | undefined };
};

/** What a watch learns from a read made after the server said it is sending. */
function afterRead(watch: Watch, order: OrderDetail): Watch {
  if (order.status === "SENDING")
    return watch.sawSending ? watch : { ...watch, sawSending: true };
  // A draft that has not moved yet may still be the send the server holds.
  const unmoved =
    order.status === "DRAFT" &&
    !watch.sawSending &&
    countRefusals(order) <= watch.of.refusalsBefore;
  return unmoved ? watch : { ...watch, over: "settled" };
}

/**
 * Follows a send the server says is already running, for a limited time,
 * believing it over a read that still shows a draft.
 */
export function useBeingSentWatch(
  { outcome, readCount, countReads }: OrderSubmission,
  order: OrderDetail | undefined,
  limitMs: number,
) {
  const answer =
    outcome?.kind === "failed" && outcome.problem.kind === "being-sent"
      ? outcome
      : null;
  const [watch, setWatch] = useState<Watch | null>(null);
  const current = answer && watch?.of === answer ? watch : null;
  if (answer && !current)
    setWatch({ of: answer, sawSending: false, over: null });
  if (current?.over === null && order && readCount !== current.of.reads) {
    const next = afterRead(current, order);
    if (next !== current) setWatch(next);
  }

  useEffect(() => {
    if (!answer) return;
    const timer = setTimeout(
      () =>
        setWatch((open) =>
          open?.of === answer && open.over === null
            ? { ...open, over: { reads: countReads() } }
            : open,
        ),
      limitMs,
    );
    return () => clearTimeout(timer);
  }, [answer, countReads, limitMs]);

  const over = current?.over ?? null;
  return {
    following: answer !== null && over === null,
    /** Set once the time ran out, with the reads made until then. */
    expired: typeof over === "object" ? over : null,
  };
}
