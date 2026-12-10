import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api/errors";
import { readSessionToken } from "@/shared/lib/session-token";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { reportTriageFailure } from "../lib/report-triage-failure";
import { saveFile } from "../lib/save-file";
import { forwardListsKey } from "./document-triage-queries";

/** Downloads the PDF of one forward; the file is never kept in the cache. */
export function useDownloadForwarded({
  source,
  id,
  fileName,
}: {
  source: DocumentTriageSource;
  id: string;
  fileName: string;
}) {
  const queryClient = useQueryClient();
  const mutationKey = [
    "document-triage",
    source.kind,
    "download-forwarded",
    id,
  ];
  const mutation = useMutation({
    mutationKey,
    mutationFn: async () => {
      const token = readSessionToken();
      const blob = await source.downloadForwarded(id);
      // Signed out, or someone else signed in, while the file was on its way.
      if (readSessionToken() !== token) return;
      saveFile(blob, fileName);
    },
    onError: (error) => {
      // Gone: read the lists again so the row stops offering the PDF.
      if (error instanceof ApiError && error.status === 410)
        void queryClient.invalidateQueries({
          queryKey: forwardListsKey(source.kind),
        });
      reportTriageFailure("download", error);
    },
    retry: false,
    networkMode: "always",
    gcTime: 0,
  });

  function download() {
    if (queryClient.isMutating({ mutationKey }) > 0) return;
    mutation.mutate();
  }

  return { download, isPending: mutation.isPending, error: mutation.error };
}
