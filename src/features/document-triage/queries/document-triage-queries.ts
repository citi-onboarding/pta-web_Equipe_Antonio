import { mutationOptions, queryOptions } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { reportTriageFailure } from "../lib/report-triage-failure";
import type { ForwardBox, ForwardReaderRole } from "../types/document-forward";
import { uploadRefusal } from "../lib/upload-failure";

type SourceKind = DocumentTriageSource["kind"];

export const uploadMutationKey = ["document-triage", "upload"] as const;

export function triageListsKey(kind: SourceKind) {
  return ["document-triage", kind, "list"] as const;
}

export function triageDetailKey(kind: SourceKind, id: string) {
  return ["document-triage", kind, "detail", id] as const;
}

export function forwardStateKey(kind: SourceKind, id: string) {
  return ["document-triage", kind, "forward-state", id] as const;
}

export function forwardListsKey(kind: SourceKind) {
  return ["document-triage", kind, "forwards"] as const;
}

function retryTriageRead(failureCount: number, error: Error) {
  if (error instanceof ApiContractError) return false;
  if (error instanceof ApiError && [400, 401, 403, 404].includes(error.status))
    return false;
  return failureCount < 1;
}

export function documentTriageListQueryOptions(
  source: DocumentTriageSource,
  page: number,
) {
  return queryOptions({
    queryKey: [...triageListsKey(source.kind), page],
    queryFn: ({ signal }) => source.list(page, signal),
    retry: retryTriageRead,
  });
}

export function documentTriageDetailQueryOptions(
  source: DocumentTriageSource,
  id: string,
) {
  return queryOptions({
    queryKey: triageDetailKey(source.kind, id),
    queryFn: ({ signal }) => source.get(id, signal),
    retry: retryTriageRead,
  });
}

export function forwardListQueryOptions(
  source: DocumentTriageSource,
  box: ForwardBox,
  page: number,
  readerRole: ForwardReaderRole,
) {
  return queryOptions({
    queryKey: [...forwardListsKey(source.kind), box, page, readerRole],
    queryFn: ({ signal }) => source.listForwards(box, page, signal, readerRole),
    retry: retryTriageRead,
  });
}

/** Whether the reader may forward a triage; a 4xx is an answer, not a failure. */
export function forwardStateQueryOptions(
  source: DocumentTriageSource,
  id: string,
) {
  return queryOptions({
    queryKey: forwardStateKey(source.kind, id),
    queryFn: ({ signal }) => source.getForwardState(id, signal),
    retry: retryTriageRead,
  });
}

/**
 * A repeated upload costs AI budget and creates a second triage: it is never
 * retried, and offline it fails at once instead of firing later. Nothing here
 * writes data into the cache; that belongs to the caller's own callback.
 */
export function uploadDocumentMutationOptions(
  source: DocumentTriageSource,
  queryClient: QueryClient,
) {
  return mutationOptions({
    mutationKey: uploadMutationKey,
    mutationFn: (file: File) => source.upload(file),
    retry: false,
    networkMode: "always",
    gcTime: 0,
    onError: (error) => reportTriageFailure("upload", error),
    // Also after an unconfirmed failure: the server may have stored it.
    onSettled: (_result, error) => {
      if (error && uploadRefusal(error)) return;
      void queryClient.invalidateQueries({
        queryKey: triageListsKey(source.kind),
      });
    },
  });
}
