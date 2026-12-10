import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";

import type { OrderImport } from "@/shared/lib/order-import";

import type { DocumentTriageSource } from "../api/document-triage-source";

/** Requests one order draft at a time per document, even across remounts. */
export function useCreateOrderDraft(source: DocumentTriageSource, id: string) {
  const queryClient = useQueryClient();
  const creating = useRef(false);
  const mutationKey = [
    "document-triage",
    source.kind,
    "create-order-draft",
    id,
  ] as const;
  const mutation = useMutation({
    mutationKey,
    mutationFn: (documentId: string) => source.createOrderDraft(documentId),
    retry: false,
    networkMode: "always",
    gcTime: 0,
  });
  const mutating = useIsMutating({ mutationKey, exact: true }) > 0;
  const isBusy = mutation.isPending || mutating;

  function create(onSuccess: (answer: OrderImport) => void) {
    // The ref covers a second click before React renders the busy state;
    // isMutating covers leaving and reopening the route while a request runs.
    if (creating.current) return;
    if (queryClient.isMutating({ mutationKey, exact: true }) > 0) return;
    creating.current = true;
    mutation.mutate(id, {
      onSuccess,
      onSettled: () => {
        creating.current = false;
      },
    });
  }

  return { create, isBusy, error: mutation.error };
}
