import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { ApiError } from "@/shared/lib/api/errors";
import { readSessionToken } from "@/shared/lib/session-token";

import type { CustomerLookupSource } from "../api/customer-lookup-source";
import { refreshFailure } from "../lib/customer-refresh-problems";
import type { CustomerRecord } from "../types/customer-lookup";
import {
  customerListsQueryKeys,
  customerRecordQueryOptions,
} from "./customer-lookup-queries";

export type RefreshOutcome =
  | { kind: "pending" }
  | { kind: "succeeded"; refreshedAt: string }
  | { kind: "wait"; minutes: number }
  | { kind: "failed" };

type RefreshRequest = {
  customer: string;
  isCurrentSession: () => boolean;
};

export function useRefreshCustomer(source: CustomerLookupSource, code: string) {
  const cache = useQueryClient();
  // Both are kept by customer code: the page stays mounted from one record to
  // the next, and a slow refresh must neither block nor label another one.
  const inFlight = useRef(new Set<string>());
  const [outcomes, setOutcomes] = useState<Record<string, RefreshOutcome>>({});
  const setOutcome = (customer: string, outcome: RefreshOutcome) =>
    setOutcomes((current) => ({ ...current, [customer]: outcome }));

  // A read still in flight is older than this record: cancel it first.
  const showRecord = async (
    record: CustomerRecord,
    request: RefreshRequest,
  ) => {
    if (!request.isCurrentSession()) return false;
    const { queryKey } = customerRecordQueryOptions(source, record.code);
    await cache.cancelQueries({ queryKey, exact: true });
    if (!request.isCurrentSession()) return false;
    cache.setQueryData(queryKey, record);
    return true;
  };

  const mutation = useMutation({
    mutationFn: ({ customer, isCurrentSession }: RefreshRequest) => {
      if (!isCurrentSession())
        throw new Error("The refresh session has ended.");
      return source.refreshCustomer(customer);
    },
    networkMode: "always",
    retry: false,
    onMutate: ({ customer }) => setOutcome(customer, { kind: "pending" }),
    onSuccess: async ({ refreshedAt, ...record }, request) => {
      if (!(await showRecord(record, request))) return;
      if (!request.isCurrentSession()) return;
      // The lists may still show this customer's old status or overdue badge.
      for (const queryKey of Object.values(customerListsQueryKeys(source)))
        void cache.invalidateQueries({ queryKey });
      setOutcome(request.customer, { kind: "succeeded", refreshedAt });
    },
    onError: async (error, request) => {
      const { customer } = request;
      if (!request.isCurrentSession()) return;
      if (error instanceof ApiError && error.status === 401) return;
      const failure = refreshFailure(error);
      if (failure.kind === "wait") {
        setOutcome(customer, failure);
        return;
      }
      if (failure.kind === "stored") {
        if (!(await showRecord(failure.record, request))) return;
        if (!request.isCurrentSession()) return;
      }
      if (failure.kind === "reread")
        void cache.invalidateQueries({
          queryKey: customerRecordQueryOptions(source, customer).queryKey,
          exact: true,
        });
      setOutcome(customer, { kind: "failed" });
    },
    onSettled: (_answer, _error, { customer }) => {
      inFlight.current.delete(customer);
    },
  });

  return {
    outcome: outcomes[code],
    refresh() {
      if (inFlight.current.has(code)) return;
      inFlight.current.add(code);
      const sessionToken = readSessionToken();
      mutation.mutate({
        customer: code,
        isCurrentSession: () => readSessionToken() === sessionToken,
      });
    },
  };
}
