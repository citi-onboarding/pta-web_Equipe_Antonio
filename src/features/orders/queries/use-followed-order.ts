import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import type { OrderSource } from "../api/order-source";
import { lastEnteredAt, remainingWait } from "../lib/order-history";
import { sendFollowUpMs } from "../lib/send-memory";
import { orderQueryOptions } from "./order-queries";
import { useSendWatch } from "./use-send-watch";
import type { OrderSubmission } from "./use-order-submission";

export const orderPollIntervalMs = 5_000;
export const orderWatchLimitMs = sendFollowUpMs;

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
  const { readCount, startedHere } = submission;
  const [polling, setPolling] = useState(false);
  const query = useQuery({
    ...orderQueryOptions(source, id),
    refetchInterval: polling ? orderPollIntervalMs : false,
    refetchIntervalInBackground: true,
  });
  const [countAtMount] = useState(readCount);
  const order = query.isFetchedAfterMount ? query.data : undefined;
  const isSending = order?.status === "SENDING";

  const { following, expired } = useSendWatch(
    id,
    submission,
    { order, at: query.dataUpdatedAt },
    orderWatchLimitMs,
  );

  // The wait counts from when the server started sending, when the history
  // says so: an order stuck for minutes offers a retry at once. A new start
  // brings a new wait.
  const sendingSince =
    order && isSending ? (lastEnteredAt(order, "SENDING") ?? null) : null;
  const [expiredFor, setExpiredFor] = useState<number | null | undefined>(
    undefined,
  );
  if (!isSending && expiredFor !== undefined) setExpiredFor(undefined);
  const sendingExpired = isSending && expiredFor === sendingSince;
  useEffect(() => {
    if (!isSending) return;
    const delay =
      sendingSince === null
        ? orderWatchLimitMs
        : remainingWait(sendingSince, orderWatchLimitMs, Date.now());
    const timer = setTimeout(() => setExpiredFor(sendingSince), delay);
    return () => clearTimeout(timer);
  }, [isSending, sendingSince]);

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
    send: { following, tooLong: stuckSending || awaitingRead, awaitingRead },
  };
}

/** What following the order means for the send controls. */
export type SendFollowUp = ReturnType<typeof useFollowedOrder>["send"];
