import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";

import { reportError } from "@/shared/lib/report-error";

import type { OrderSource } from "../api/order-source";
import {
  submissionProblem,
  type SubmissionProblem,
} from "../lib/submission-problems";
import { countRefusals } from "../lib/order-refusals";
import type { OrderDetail } from "../types/order";
import { orderQueryKey } from "./order-queries";

export type SendRequest =
  { action: "submit"; quote?: string } | { action: "retry" };

type Outcome =
  | { kind: "sent"; valuesChanged: boolean }
  | {
      kind: "failed";
      action: SendRequest["action"];
      problem: SubmissionProblem;
      /** Reads of the order made, and refusals it held, before this answer. */
      reads: number | undefined;
      refusalsBefore: number;
    };

/** Outcomes after which only a new read says what may be done next. */
const waitsForRead: ReadonlySet<SubmissionProblem["kind"]> = new Set([
  "send-failed",
  "unconfirmed",
  "being-sent",
  "credit-blocked",
]);

/**
 * Sends and retries one order. It lives in the page, not in the panel, so the
 * outcome survives the switch between the editor and the read-only detail.
 * Nothing here sends without a call from a click.
 */
export function useOrderSubmission(source: OrderSource, id: string) {
  const cache = useQueryClient();
  const orderKey = orderQueryKey(source, id);
  const mutationKey = ["orders", source.kind, "send", id];
  // Kept apart from the order, so a reread without the number cannot erase it.
  const numberKey = ["orders", source.kind, "sent-number", id];
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [lockedAt, setLockedAt] = useState<{ reads?: number } | null>(null);
  const [startedHere, setStartedHere] = useState(false);
  const inFlight = useRef(false);
  const wantsFocus = useRef(false);
  const refusalsAtClick = useRef(0);
  const countReads = useCallback(
    () => cache.getQueryState(orderQueryKey(source, id))?.dataUpdateCount,
    [cache, source, id],
  );
  // A read that returns the same order changes no data, so the page is told
  // about the count itself; otherwise it would stay locked.
  const readCount = useSyncExternalStore(
    useCallback(
      (onChange) => cache.getQueryCache().subscribe(onChange),
      [cache],
    ),
    countReads,
  );

  const mutation = useMutation({
    mutationKey,
    // The default mode pauses an offline mutation and sends it by itself later.
    networkMode: "always",
    retry: false,
    // A read sent before the send may answer after it with the older order.
    onMutate: () => cache.cancelQueries({ queryKey: orderKey }),
    mutationFn: (request: SendRequest) =>
      request.action === "retry"
        ? source.retry(id)
        : source.submit(id, request.quote),
    onSuccess: async ({ erpOrderNumber, valuesChanged }) => {
      await cache.cancelQueries({ queryKey: orderKey });
      cache.setQueryDefaults(numberKey, { gcTime: Infinity });
      cache.setQueryData(numberKey, erpOrderNumber);
      cache.setQueryData<OrderDetail>(
        orderKey,
        (order) => order && { ...order, status: "SENT", erpOrderNumber },
      );
      setOutcome({ kind: "sent", valuesChanged });
      void cache.invalidateQueries({ queryKey: orderKey });
    },
    onError: (error, { action }) => {
      const problem = submissionProblem(error);
      // The error and its body stay here: only the status is reported.
      if ("unexpectedStatus" in problem && problem.unexpectedStatus)
        void reportError(
          new Error(
            `Order send failed with an unexpected response (status ${problem.unexpectedStatus}).`,
          ),
        );
      setOutcome({
        kind: "failed",
        action,
        problem,
        reads: countReads(),
        refusalsBefore: refusalsAtClick.current,
      });
      if (waitsForRead.has(problem.kind)) setLockedAt({ reads: countReads() });
      if (problem.kind !== "refused" || problem.reread)
        void cache.invalidateQueries({ queryKey: orderKey });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });
  const running = useIsMutating({ mutationKey, exact: true }) > 0;
  const locked = lockedAt !== null && lockedAt.reads === readCount;

  function send(request: SendRequest) {
    if (inFlight.current || locked || cache.isMutating({ mutationKey })) return;
    inFlight.current = true;
    wantsFocus.current = true;
    const order = cache.getQueryData<OrderDetail>(orderKey);
    refusalsAtClick.current = order ? countRefusals(order) : 0;
    setStartedHere(true);
    setOutcome(null);
    setLockedAt(null);
    mutation.mutate(request);
  }

  return {
    send,
    /** Forgets the last answer, for instance once the items change. */
    clear: () => setOutcome(null),
    sending: running || mutation.isPending,
    locked,
    /** Reads of the order that succeeded, as of this render and as of now. */
    readCount,
    countReads,
    outcome,
    startedHere,
    sentNumber: cache.getQueryData<number>(numberKey),
    /** Whether the result of a send still has to receive the focus. */
    focusPending: useCallback(() => wantsFocus.current, []),
    focusSettled: useCallback(() => {
      wantsFocus.current = false;
    }, []),
  };
}

export type OrderSubmission = ReturnType<typeof useOrderSubmission>;
