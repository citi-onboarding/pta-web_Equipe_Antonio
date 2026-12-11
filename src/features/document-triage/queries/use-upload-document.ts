import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { SCAN_DURATION_MS } from "../lib/scan-duration";
import {
  triageDetailKey,
  uploadDocumentMutationOptions,
  uploadMutationKey,
} from "./document-triage-queries";

/** Sends one document at a time, wherever in the portal it was started. */
export function useUploadDocument({
  source,
  onUploaded,
}: {
  source: DocumentTriageSource;
  onUploaded: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const sending = useRef(false);
  const mutation = useMutation(
    uploadDocumentMutationOptions(source, queryClient),
  );
  const [holding, setHolding] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isBusy =
    useIsMutating({ mutationKey: uploadMutationKey }) > 0 || holding;

  useEffect(() => () => clearTimeout(holdTimer.current), []);

  function send(file: File) {
    // The ref covers a second submit before React renders the busy state.
    if (sending.current) return;
    if (queryClient.isMutating({ mutationKey: uploadMutationKey }) > 0) return;
    sending.current = true;
    const startedAt = Date.now();

    // Per-call callbacks do not run once the caller unmounted, so an answer
    // arriving after sign-out writes nothing and goes nowhere.
    mutation.mutate(file, {
      onSuccess: (result) => {
        const finish = () => {
          setHolding(false);
          queryClient.setQueryData(
            triageDetailKey(source.kind, result.id),
            result,
          );
          onUploaded(result.id);
        };
        // A quick answer waits for the scan animation to finish; errors never
        // reach here, so they stop the animation at once.
        const remaining = SCAN_DURATION_MS - (Date.now() - startedAt);
        if (remaining <= 0) {
          finish();
          return;
        }
        setHolding(true);
        holdTimer.current = setTimeout(finish, remaining);
      },
      onSettled: () => {
        sending.current = false;
      },
    });
  }

  return { send, isBusy, error: mutation.error, reset: mutation.reset };
}
