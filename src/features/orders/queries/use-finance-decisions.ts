import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";

import { ApiError } from "@/shared/lib/api/errors";
import { reportError } from "@/shared/lib/report-error";

import type { OrderSource } from "../api/order-source";
import { financeProblem, type FinanceProblem } from "../lib/finance-problems";
import { orderQueryKey } from "./order-queries";
import { financeQueueQueryKey } from "./finance-queries";

export type DecisionRequest = { id: string; customer: string } & (
  | { action: "approve"; authorizedBy?: string }
  | { action: "reject"; reason: string }
);

export type DecisionOutcome =
  | {
      kind: "approved";
      customer: string;
      erpOrderNumber: number;
      valuesChanged: boolean;
    }
  | { kind: "rejected"; customer: string }
  | { kind: "failed"; customer: string; problem: FinanceProblem };

/**
 * One read of the queue: how many reads its cache entry holds and when the
 * last one ended. The count alone repeats once the entry is dropped and read
 * again, and the time alone is unknown while the queue is not in the cache.
 */
type QueueRead = { reads: number | undefined; at: number | undefined };

/**
 * Approves and rejects the orders of the queue, one decision at a time: an
 * approval can take about a minute and the ERP limits its use. Nothing here
 * decides without a call from a click and nothing is ever repeated: after a
 * decision, or an answer that may have reached the server, every decision
 * waits for a new read of the queue. The lock lives in the cache, so it holds
 * when the approver leaves the page and comes back.
 */
export function useFinanceDecisions(source: OrderSource) {
  const cache = useQueryClient();
  const queueKey = financeQueueQueryKey(source);
  const mutationKey = ["orders", source.kind, "finance-decision"];
  const lockKey = ["orders", source.kind, "finance-lock"];
  const [outcome, setOutcome] = useState<DecisionOutcome | null>(null);
  const inFlight = useRef(false);
  const subscribe = useCallback(
    (onChange: () => void) => cache.getQueryCache().subscribe(onChange),
    [cache],
  );
  const reads = useSyncExternalStore(
    subscribe,
    () => cache.getQueryState(queueKey)?.dataUpdateCount,
  );
  const readAt = useSyncExternalStore(
    subscribe,
    () => cache.getQueryState(queueKey)?.dataUpdatedAt,
  );
  const lock = useSyncExternalStore(subscribe, () =>
    cache.getQueryData<QueueRead>(lockKey),
  );
  // Any read that ends after the lock frees the page, even one of a queue
  // the cache dropped and read again from the start.
  const locked =
    lock !== undefined && lock.reads === reads && lock.at === readAt;

  function lockUntilRead() {
    const state = cache.getQueryState(queueKey);
    cache.setQueryDefaults(lockKey, { gcTime: Infinity });
    cache.setQueryData<QueueRead>(lockKey, {
      reads: state?.dataUpdateCount,
      at: state?.dataUpdatedAt,
    });
  }

  const mutation = useMutation({
    mutationKey,
    // The default mode pauses an offline mutation and sends it by itself later.
    networkMode: "always",
    retry: false,
    mutationFn: async (request: DecisionRequest): Promise<DecisionOutcome> => {
      if (request.action === "approve") {
        const { erpOrderNumber, valuesChanged } = await source.approve(
          request.id,
          request.authorizedBy,
        );
        return {
          kind: "approved",
          customer: request.customer,
          erpOrderNumber,
          valuesChanged,
        };
      }
      await source.reject(request.id, request.reason);
      return { kind: "rejected", customer: request.customer };
    },
    onSuccess: (decision, { id }) => {
      setOutcome(decision);
      // The rows on screen are from before the decision: another order of the
      // same customer still shows the old available limit until the reread.
      lockUntilRead();
      void cache.invalidateQueries({ queryKey: queueKey });
      void cache.invalidateQueries({ queryKey: orderQueryKey(source, id) });
      void cache.invalidateQueries({
        queryKey: ["orders", source.kind, "list"],
      });
    },
    onError: (error, request) => {
      const problem = financeProblem(request.action, error);
      setOutcome({ kind: "failed", customer: request.customer, problem });
      // The error and its body stay here: only the status is reported.
      if (problem.kind === "unexpected" && error instanceof ApiError)
        void reportError(
          new Error(
            `Order decision failed with an unexpected response (status ${error.status}).`,
          ),
        );
      if (problem.kind === "unconfirmed") lockUntilRead();
      void cache.invalidateQueries({ queryKey: queueKey });
      void cache.invalidateQueries({
        queryKey: orderQueryKey(source, request.id),
      });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });
  const running = useIsMutating({ mutationKey, exact: true }) > 0;

  function decide(request: DecisionRequest, onSettled?: () => void) {
    if (inFlight.current || locked || cache.isMutating({ mutationKey }) > 0)
      return;
    inFlight.current = true;
    setOutcome(null);
    mutation.mutate(request, { onSettled });
  }

  return {
    decide,
    /** Every decision button of the page is locked while this holds. */
    busy: running || mutation.isPending || locked,
    outcome,
  };
}
