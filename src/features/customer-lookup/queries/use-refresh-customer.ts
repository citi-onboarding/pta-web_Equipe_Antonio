import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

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

export function useRefreshCustomer(source: CustomerLookupSource, code: string) {
  const cache = useQueryClient();
  // Both are kept by customer code: the page stays mounted from one record to
  // the next, and a slow refresh must neither block nor label another one.
  const inFlight = useRef(new Set<string>());
  const [outcomes, setOutcomes] = useState<Record<string, RefreshOutcome>>({});
  const setOutcome = (customer: string, outcome: RefreshOutcome) =>
    setOutcomes((current) => ({ ...current, [customer]: outcome }));

  // A read still in flight is older than this record: cancel it first.
  const showRecord = async (record: CustomerRecord) => {
    const { queryKey } = customerRecordQueryOptions(source, record.code);
    await cache.cancelQueries({ queryKey, exact: true });
    cache.setQueryData(queryKey, record);
  };

  const mutation = useMutation({
    mutationFn: (customer: string) => source.refreshCustomer(customer),
    networkMode: "always",
    retry: false,
    onMutate: (customer) => setOutcome(customer, { kind: "pending" }),
    onSuccess: async ({ refreshedAt, ...record }, customer) => {
      await showRecord(record);
      // The lists may still show this customer's old status or overdue badge.
      for (const queryKey of Object.values(customerListsQueryKeys(source)))
        void cache.invalidateQueries({ queryKey });
      setOutcome(customer, { kind: "succeeded", refreshedAt });
    },
    onError: async (error, customer) => {
      const failure = refreshFailure(error);
      if (failure.kind === "wait") {
        setOutcome(customer, failure);
        return;
      }
      if (failure.kind === "stored") await showRecord(failure.record);
      if (failure.kind === "reread")
        void cache.invalidateQueries({
          queryKey: customerRecordQueryOptions(source, customer).queryKey,
          exact: true,
        });
      setOutcome(customer, { kind: "failed" });
    },
    onSettled: (_answer, _error, customer) => {
      inFlight.current.delete(customer);
    },
  });

  return {
    outcome: outcomes[code],
    refresh() {
      if (inFlight.current.has(code)) return;
      inFlight.current.add(code);
      mutation.mutate(code);
    },
  };
}
