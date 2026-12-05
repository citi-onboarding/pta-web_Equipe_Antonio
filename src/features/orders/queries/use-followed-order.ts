import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import type { OrderSource } from "../api/order-source";
import { countRefusals } from "../lib/order-refusals";
import type { OrderDetail } from "../types/order";
import { orderQueryOptions } from "./order-queries";
import type { OrderSubmission } from "./use-order-submission";

export const orderPollIntervalMs = 5_000;
export const orderWatchLimitMs = 125_000;

type BeingSentWatch = {
  /** The answer that opened it; a new answer is a new watch. */
  of: NonNullable<OrderSubmission["outcome"]>;
  sawSending: boolean;
  /** `reads` is the count when the time ran out. */
  over: null | "settled" | { reads: number | undefined };
};

/** What a watch learns from a read made after the server said it is sending. */
function afterRead(
  watch: BeingSentWatch,
  order: OrderDetail,
  refusalsBefore: number,
): BeingSentWatch {
  if (order.status === "SENDING")
    return watch.sawSending ? watch : { ...watch, sawSending: true };
  const fellBack =
    order.status === "DRAFT" &&
    !watch.sawSending &&
    countRefusals(order) <= refusalsBefore;
  // A draft that has not moved yet may still be the send the server holds.
  return fellBack ? watch : { ...watch, over: "settled" };
}

function isTransient(error: Error) {
  if (error instanceof ApiContractError) return false;
  if (!(error instanceof ApiError)) return true;
  return error.status === 408 || error.status === 429 || error.status >= 500;
}

/**
 * Reads one order and keeps reading it while it is being sent, for a limited
 * time. It only reads: no timer here ever sends.
 */
export function useFollowedOrder(
  source: OrderSource,
  id: string,
  submission: OrderSubmission,
) {
  const { outcome, readCount, startedHere } = submission;
  const [polling, setPolling] = useState(false);
  const query = useQuery({
    ...orderQueryOptions(source, id),
    refetchInterval: polling ? orderPollIntervalMs : false,
    refetchIntervalInBackground: true,
  });
  const [countAtMount] = useState(readCount);
  const order = query.isFetchedAfterMount ? query.data : undefined;
  const isSending = order?.status === "SENDING";

  const beingSent =
    outcome?.kind === "failed" && outcome.problem.kind === "being-sent"
      ? outcome
      : null;
  const [watch, setWatch] = useState<BeingSentWatch | null>(null);
  const current = beingSent && watch?.of === beingSent ? watch : null;
  if (beingSent && !current)
    setWatch({ of: beingSent, sawSending: false, over: null });
  const following = beingSent !== null && (current?.over ?? null) === null;
  if (current && current.over === null && order) {
    if (readCount !== beingSent?.reads) {
      const next = afterRead(current, order, beingSent?.refusalsBefore ?? 0);
      if (next !== current) setWatch(next);
    }
  }

  useEffect(() => {
    if (!beingSent) return;
    const timer = setTimeout(
      () =>
        setWatch((open) =>
          open?.of === beingSent && open.over === null
            ? { ...open, over: { reads: submission.countReads() } }
            : open,
        ),
      orderWatchLimitMs,
    );
    return () => clearTimeout(timer);
    // The window belongs to the answer; nothing else restarts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beingSent]);

  const [sendingExpired, setSendingExpired] = useState(false);
  if (!isSending && sendingExpired) setSendingExpired(false);
  useEffect(() => {
    if (!isSending) return;
    const timer = setTimeout(() => setSendingExpired(true), orderWatchLimitMs);
    return () => clearTimeout(timer);
  }, [isSending]);

  const expired =
    current && typeof current.over === "object" ? current.over : null;
  const stuckSending =
    !following && isSending && (sendingExpired || expired !== null);
  // The time ran out on a draft: only a later read says it may be sent.
  const awaitingRead =
    expired !== null &&
    order?.status === "DRAFT" &&
    expired.reads === readCount;

  const shouldPoll = following || (isSending && !stuckSending);
  if (shouldPoll !== polling) setPolling(shouldPoll);

  // A blip while a send is followed keeps what the server last confirmed.
  const stale =
    query.error !== null &&
    isTransient(query.error) &&
    readCount !== countAtMount &&
    (following || isSending || startedHere);

  return {
    query,
    failure: stale ? null : query.error,
    stale,
    following,
    tooLong: stuckSending || awaitingRead,
    awaitingRead,
  };
}
