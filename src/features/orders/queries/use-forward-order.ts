import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";

import { ApiError } from "@/shared/lib/api/errors";
import { reportError } from "@/shared/lib/report-error";

import type { OrderSource } from "../api/order-source";
import { financeProblem, type FinanceProblem } from "../lib/finance-problems";
import type { OrderDetail } from "../types/order";
import { orderQueryKey } from "./order-queries";

/**
 * Forwards one credit-blocked order to finance. It lives in the page, not in
 * the panel, so its state survives the switch between the editor and the
 * read-only detail. Nothing here sends without a call from a click, and a
 * second activation while one is in flight is ignored.
 */
export function useForwardOrder(
  source: OrderSource,
  id: string,
  onForwarded: () => void,
) {
  const cache = useQueryClient();
  const orderKey = orderQueryKey(source, id);
  const inFlight = useRef(false);
  const wantsFocus = useRef(false);
  const [problem, setProblem] = useState<FinanceProblem | null>(null);

  const mutation = useMutation({
    mutationKey: ["orders", source.kind, "forward", id],
    // The default mode pauses an offline mutation and sends it by itself later.
    networkMode: "always",
    retry: false,
    onMutate: () => cache.cancelQueries({ queryKey: orderKey }),
    mutationFn: (justification: string) => source.forward(id, justification),
    onSuccess: ({ status }) => {
      cache.setQueryData<OrderDetail>(
        orderKey,
        (order) => order && { ...order, status },
      );
      setProblem(null);
      onForwarded();
      void cache.invalidateQueries({ queryKey: orderKey });
    },
    onError: (error) => {
      wantsFocus.current = false;
      const failure = financeProblem("forward", error);
      setProblem(failure);
      // The error and its body stay here: only the status is reported.
      if (failure.kind === "unexpected" && error instanceof ApiError)
        void reportError(
          new Error(
            `Order forward failed with an unexpected response (status ${error.status}).`,
          ),
        );
      void cache.invalidateQueries({ queryKey: orderKey });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  function forward(justification: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    wantsFocus.current = true;
    setProblem(null);
    mutation.mutate(justification);
  }

  return {
    forward,
    pending: mutation.isPending,
    /** The fixed message for the last failure, never server text. */
    message:
      problem && "message" in problem && problem.message
        ? problem.message
        : null,
    /** Whether the notice that replaces the panel still has to take the focus. */
    focusPending: useCallback(() => wantsFocus.current, []),
    focusSettled: useCallback(() => {
      wantsFocus.current = false;
    }, []),
  };
}

export type OrderForwarding = ReturnType<typeof useForwardOrder>;
