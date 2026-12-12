import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { reportError } from "@/shared/lib/report-error";

import type { OrderSource } from "../api/order-source";
import {
  submissionProblem,
  type SubmissionProblem,
} from "../lib/submission-problems";
import { countRefusals } from "../lib/order-refusals";
import {
  forgetRememberedSend,
  rememberedSend,
  rememberSend,
  restartRememberedSend,
  sendMemorySnapshot,
  subscribeToSendMemory,
} from "../lib/send-memory";
import type { OrderDetail } from "../types/order";
import { importLinesQueryKey, orderQueryKey } from "./order-queries";

export type SendRequest =
  | { action: "submit"; quote?: string; reviewConfirmed?: boolean }
  | { action: "retry" };

/** A request, with when its activation was remembered in the tab. */
type Activation = { request: SendRequest; since: number };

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
 * Each activation is remembered in the tab until its answer, or a read, says
 * how it ended, so leaving or reloading the page keeps the send followed.
 * Nothing here sends without a call from a click.
 */
export function useOrderSubmission(
  source: OrderSource,
  id: string,
  userId: string,
) {
  const cache = useQueryClient();
  const orderKey = orderQueryKey(source, id);
  const mutationKey = ["orders", source.kind, "send", id];
  // Kept apart from the order, so a reread without the number cannot erase it.
  const numberKey = ["orders", source.kind, "sent-number", id];
  // The reads made when an answer locked sending until a new read. Kept in
  // the cache, not in the page, so an answer that arrives after the seller
  // left and reopened the order still locks the page now open.
  const lockKey = ["orders", source.kind, "send-lock", id];
  const [outcome, setOutcome] = useState<Outcome | null>(null);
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
  const memory = useSyncExternalStore(
    subscribeToSendMemory,
    sendMemorySnapshot,
  );
  const remembered = useMemo(
    () => rememberedSend(memory, cache, id, userId),
    [memory, cache, id, userId],
  );
  const lockedAt = useSyncExternalStore(
    useCallback(
      (onChange) => cache.getQueryCache().subscribe(onChange),
      [cache],
    ),
    () => cache.getQueryData<{ reads: number | undefined }>(lockKey),
  );
  // A send remembered when the page opened was started before it: from here
  // on, the page treats it as its own.
  const [resumed] = useState(remembered !== null);

  const mutation = useMutation({
    mutationKey,
    // The default mode pauses an offline mutation and sends it by itself later.
    networkMode: "always",
    retry: false,
    // A read sent before the send may answer after it with the older order.
    onMutate: () => cache.cancelQueries({ queryKey: orderKey }),
    mutationFn: ({ request }: Activation) =>
      request.action === "retry"
        ? source.retry(id)
        : source.submit(id, {
            priceQuote: request.quote,
            reviewConfirmed: request.reviewConfirmed,
          }),
    onSuccess: async ({ erpOrderNumber, valuesChanged }, { since }) => {
      forgetRememberedSend(id, since);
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
    onError: (error, { request: { action }, since }) => {
      const problem = submissionProblem(error);
      // Already being sent: the follow-up starts again from this answer.
      // Any other answer says how this send ended.
      if (problem.kind === "being-sent")
        restartRememberedSend(cache, id, since);
      else forgetRememberedSend(id, since);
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
      if (waitsForRead.has(problem.kind)) {
        cache.setQueryDefaults(lockKey, { gcTime: Infinity });
        cache.setQueryData(lockKey, { reads: countReads() });
      }
      if (problem.kind === "import-review-required")
        void cache.invalidateQueries({
          queryKey: importLinesQueryKey(source, id),
        });
      if (problem.kind !== "refused" || problem.reread)
        void cache.invalidateQueries({ queryKey: orderKey });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });
  const running = useIsMutating({ mutationKey, exact: true }) > 0;
  const locked = lockedAt !== undefined && lockedAt.reads === readCount;

  function send(request: SendRequest) {
    // A send the tab still follows is not sent again, whatever the screen shows.
    if (
      inFlight.current ||
      locked ||
      remembered !== null ||
      cache.isMutating({ mutationKey })
    )
      return;
    inFlight.current = true;
    wantsFocus.current = true;
    const order = cache.getQueryData<OrderDetail>(orderKey);
    refusalsAtClick.current = order ? countRefusals(order) : 0;
    const since = rememberSend(cache, id, userId, {
      status: order?.status ?? "DRAFT",
      history: order?.history.length ?? 0,
      refusals: refusalsAtClick.current,
    });
    setStartedHere(true);
    setOutcome(null);
    cache.removeQueries({ queryKey: lockKey, exact: true });
    mutation.mutate({ request, since });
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
    startedHere: startedHere || resumed,
    /** The send remembered in the tab for this order and user, if any. */
    remembered,
    sentNumber: cache.getQueryData<number>(numberKey),
    /** Whether the result of a send still has to receive the focus. */
    focusPending: useCallback(() => wantsFocus.current, []),
    focusSettled: useCallback(() => {
      wantsFocus.current = false;
    }, []),
  };
}

export type OrderSubmission = ReturnType<typeof useOrderSubmission>;
