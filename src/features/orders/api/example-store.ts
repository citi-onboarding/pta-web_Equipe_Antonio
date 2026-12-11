import type { QueryClient } from "@tanstack/react-query";

import type { Order, OrderDetail } from "../types/order";
import type { StoredReview } from "./example-import-review";
import { exampleOrders } from "./example-orders";

const draftIdsKey = ["orders", "example", "tab", "drafts"] as const;
const lastNumberKey = ["orders", "example", "tab", "last-number"] as const;
// The sample order that is already sent holds this number.
const seededNumber = 70001;

type StoredDraft = OrderDetail & { credit: Order["credit"] };

/** What the sample orders keep while the tab lives, in its query cache. */
export function createExampleStore(cache: QueryClient) {
  // A draft lives under the same key its detail query reads.
  const draftKey = (id: string) => ["orders", "example", id];
  // A seed that was sent again keeps its new state beside the untouched seed.
  const changedSeedKey = (id: string) => ["orders", "example", "tab", id];
  const reviewKey = (id: string) => ["orders", "example", "tab", "review", id];
  // Draft records and the draft index belong to the same tab cache.
  cache.setQueryDefaults(["orders", "example"], { gcTime: Infinity });

  const draftIds = () => cache.getQueryData<string[]>(draftIdsKey) ?? [];
  const storeDraft = (order: StoredDraft) =>
    cache.setQueryData<StoredDraft>(draftKey(order.id), order) ?? order;

  return {
    draftIds,
    storeDraft,
    readDraft: (id: string) => cache.getQueryData<OrderDetail>(draftKey(id)),
    addDraft(order: StoredDraft) {
      const stored = storeDraft(order);
      cache.setQueryData<string[]>(draftIdsKey, [...draftIds(), order.id]);
      return stored;
    },
    readSeed: (seed: (typeof exampleOrders)[number]) =>
      cache.getQueryData<OrderDetail>(changedSeedKey(seed.summary.id)) ??
      seed.detail,
    write(order: OrderDetail) {
      const seeded = exampleOrders.some((seed) => seed.summary.id === order.id);
      cache.setQueryData(
        seeded ? changedSeedKey(order.id) : draftKey(order.id),
        order,
      );
    },
    readReview: (id: string) => cache.getQueryData<StoredReview>(reviewKey(id)),
    writeReview: (id: string, review: StoredReview) =>
      cache.setQueryData<StoredReview>(reviewKey(id), review),
    nextNumber() {
      const next =
        (cache.getQueryData<number>(lastNumberKey) ?? seededNumber) + 1;
      cache.setQueryData(lastNumberKey, next);
      return next;
    },
  };
}
