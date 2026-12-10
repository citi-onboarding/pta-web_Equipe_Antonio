import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { isAlreadyForwarded } from "../lib/forward-problems";
import { reportTriageFailure } from "../lib/report-triage-failure";
import type {
  DocumentForward,
  ForwardDestination,
  ForwardState,
} from "../types/document-forward";
import { forwardListsKey, forwardStateKey } from "./document-triage-queries";

/** Confirms one forward at a time per document, even across remounts. */
export function useForwardDocument(source: DocumentTriageSource, id: string) {
  const queryClient = useQueryClient();
  const sending = useRef(false);
  const mutationKey = ["document-triage", source.kind, "forward", id] as const;
  const mutation = useMutation({
    mutationKey,
    mutationFn: (destination: ForwardDestination) =>
      source.forwardDocument(id, destination),
    onSuccess: (forward: DocumentForward) => {
      queryClient.setQueryData<ForwardState>(forwardStateKey(source.kind, id), {
        canForward: false,
        forward: {
          destination: forward.destination,
          forwardedAt: forward.forwardedAt,
        },
      });
      void queryClient.invalidateQueries({
        queryKey: forwardListsKey(source.kind),
      });
    },
    onError: (error) => {
      reportTriageFailure("forward", error);
      // Someone chose another destination first: show what the server holds.
      if (isAlreadyForwarded(error))
        void queryClient.invalidateQueries({
          queryKey: forwardStateKey(source.kind, id),
        });
    },
    retry: false,
    networkMode: "always",
    gcTime: 0,
  });
  const mutating = useIsMutating({ mutationKey, exact: true }) > 0;
  const isBusy = mutation.isPending || mutating;

  function forward(destination: ForwardDestination) {
    // The ref covers a second click before React renders the busy state;
    // isMutating covers leaving and reopening the route while a request runs.
    if (sending.current) return;
    if (queryClient.isMutating({ mutationKey, exact: true }) > 0) return;
    sending.current = true;
    mutation.mutate(destination, {
      onSettled: () => {
        sending.current = false;
      },
    });
  }

  return { forward, isBusy, error: mutation.error };
}
