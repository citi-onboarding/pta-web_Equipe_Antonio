import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";

import type { OrderSource } from "../api/order-source";
import { returnToDraftMessage } from "../lib/return-to-draft-problems";
import type { OrderDetail, OrderReturned } from "../types/order";
import { orderQueryKey } from "./order-queries";

export function useReturnToDraft(
  source: OrderSource,
  id: string,
  onReturned: () => void,
) {
  const cache = useQueryClient();
  const orderKey = orderQueryKey(source, id);
  const mutationKey = ["orders", source.kind, "back-to-draft", id];
  const inFlight = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const running = useIsMutating({ mutationKey, exact: true }) > 0;

  const mutation = useMutation<OrderReturned, Error, boolean>({
    mutationKey,
    networkMode: "always",
    retry: false,
    onMutate: () => cache.cancelQueries({ queryKey: orderKey }),
    mutationFn: () => source.returnToDraft(id),
    onSuccess: ({ status }) => {
      onReturned();
      cache.setQueryData<OrderDetail>(
        orderKey,
        (order) => order && { ...order, status, canReturnToDraft: false },
      );
      void cache.invalidateQueries({ queryKey: orderKey });
      void cache.invalidateQueries({
        queryKey: ["orders", source.kind, "list"],
      });
    },
    onError: (error, isOwner) => {
      setMessage(returnToDraftMessage(error, isOwner));
      void cache.invalidateQueries({ queryKey: orderKey });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  function returnToDraft(isOwner: boolean) {
    if (inFlight.current || cache.isMutating({ mutationKey, exact: true }) > 0)
      return;
    inFlight.current = true;
    setMessage(null);
    mutation.mutate(isOwner);
  }

  return { returnToDraft, pending: mutation.isPending || running, message };
}
