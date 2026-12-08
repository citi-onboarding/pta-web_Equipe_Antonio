import { useMutation } from "@tanstack/react-query";

import type { DocumentTriageSource } from "../api/document-triage-source";

export function useCreateOrderDraft(source: DocumentTriageSource) {
  return useMutation({
    mutationKey: ["document-triage", source.kind, "create-order-draft"],
    mutationFn: (id: string) => source.createOrderDraft(id),
    retry: false,
    networkMode: "always",
    gcTime: 0,
  });
}
