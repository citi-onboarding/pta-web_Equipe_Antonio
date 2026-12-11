import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { OrderSource } from "../api/order-source";
import type { ImportReviewInput } from "../api/save-import-review";
import { needsOrderRead, orderProblem } from "../lib/order-problems";
import { importLinesQueryKey, orderQueryKey } from "./order-queries";

function failureMessage(error: Error): string {
  switch (orderProblem(error)?.type) {
    case "import-review-stale-items":
      return "Os itens mudaram. Confira o pedido e conclua a revisão de novo.";
    case "order-not-draft":
      return "O pedido não aceita mais alterações.";
    default:
      return "Não foi possível gravar a revisão. Tente de novo.";
  }
}

/** Stores the seller's decisions. Nothing here saves without a click. */
export function useImportReview(
  source: OrderSource,
  id: string,
  onSaved: () => void,
) {
  const cache = useQueryClient();
  const linesKey = importLinesQueryKey(source, id);
  const mutation = useMutation({
    // The default mode pauses an offline mutation and sends it by itself later.
    networkMode: "always",
    retry: false,
    // A read sent before the save may answer after it with the older review.
    onMutate: () => cache.cancelQueries({ queryKey: linesKey }),
    mutationFn: (review: ImportReviewInput) =>
      source.saveImportReview(id, review),
    onSuccess: (imported) => {
      cache.setQueryData(linesKey, imported);
      onSaved();
    },
    onError: (error) => {
      if (!needsOrderRead(error)) return;
      void cache.invalidateQueries({ queryKey: orderQueryKey(source, id) });
      void cache.invalidateQueries({ queryKey: linesKey });
    },
  });

  return {
    save: mutation.mutate,
    saving: mutation.isPending,
    failure: mutation.error ? failureMessage(mutation.error) : null,
  };
}
