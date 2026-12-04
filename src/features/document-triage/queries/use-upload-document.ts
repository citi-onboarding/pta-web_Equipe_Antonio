import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";

import type { DocumentTriageSource } from "../api/document-triage-source";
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
  const isBusy = useIsMutating({ mutationKey: uploadMutationKey }) > 0;

  function send(file: File) {
    // The ref covers a second submit before React renders the busy state.
    if (sending.current) return;
    if (queryClient.isMutating({ mutationKey: uploadMutationKey }) > 0) return;
    sending.current = true;

    // Per-call callbacks do not run once the caller unmounted, so an answer
    // arriving after sign-out writes nothing and goes nowhere.
    mutation.mutate(file, {
      onSuccess: (result) => {
        queryClient.setQueryData(
          triageDetailKey(source.kind, result.id),
          result,
        );
        onUploaded(result.id);
      },
      onSettled: () => {
        sending.current = false;
      },
    });
  }

  return { send, isBusy, error: mutation.error, reset: mutation.reset };
}
