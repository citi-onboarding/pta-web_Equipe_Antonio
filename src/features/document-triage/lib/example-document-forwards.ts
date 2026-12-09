import { ApiError } from "@/shared/lib/api/errors";

import {
  documentForwardSchema,
  forwardListSchema,
  forwardStateSchema,
} from "../types/document-forward";
import type {
  DocumentForward,
  ForwardBox,
  ForwardDestination,
  ForwardList,
  ForwardReaderRole,
  ForwardState,
} from "../types/document-forward";
import {
  exampleDocumentBlob,
  getExampleTriage,
} from "./example-document-triage";

const problemBase = "https://node-boilerplate.dev/problems/";

function refusal(status: number, type?: string) {
  return new ApiError("Sample forward refused.", {
    status,
    url: "example",
    body: type ? { type: `${problemBase}${type}` } : undefined,
  });
}

/** What other people forwarded to the reader's role. Invented, like all samples. */
const receivedSamples = forwardListSchema.parse({
  items: [
    {
      documentId: "4a1e6c2d-8f3b-4b7a-9d52-1c0e8a7f3b21",
      fileName: "Aviso de débito - exemplo.pdf",
      destination: "FINANCE",
      summary: "Aviso de débito bancário.\nTarifa cobrada na conta de exemplo.",
      forwardedAt: "2026-12-08T14:10:00.000Z",
      forwardedBy: { role: "SELLER" },
      fileAvailable: true,
    },
    {
      documentId: "5b2f7d3e-9a4c-4c8b-8e63-2d1f9b8a4c32",
      fileName: "apagado",
      destination: "FINANCE",
      summary: null,
      forwardedAt: "2026-08-20T13:00:00.000Z",
      forwardedBy: { role: "SELLER" },
      fileAvailable: false,
    },
  ],
  page: 1,
  totalPages: 1,
});

/**
 * Forwards made while the sample is open, kept in memory like the other
 * samples: nothing is sent and a new session starts empty.
 */
export function createExampleForwards() {
  const made = new Map<string, DocumentForward>();

  function forwardable(documentId: string) {
    const triage = getExampleTriage(documentId);
    if (triage.status !== "classified" || triage.documentType !== "other")
      throw refusal(409, "document-not-forwardable");
    return triage;
  }

  return {
    forward(
      documentId: string,
      destination: ForwardDestination,
    ): DocumentForward {
      const triage = forwardable(documentId);
      const existing = made.get(documentId);
      if (existing) {
        if (existing.destination === destination) return existing;
        throw refusal(409, "document-already-forwarded");
      }
      const forward = documentForwardSchema.parse({
        documentId,
        destination,
        summary: triage.forwarding?.summary ?? null,
        forwardedAt: new Date().toISOString(),
        forwardedBy: { role: "SELLER" },
      });
      made.set(documentId, forward);
      return forward;
    },

    state(documentId: string): ForwardState {
      const triage = getExampleTriage(documentId);
      // The server answers 404 to a reader who is not the uploader of an
      // other document; an order is never one.
      if (triage.status !== "classified" || triage.documentType !== "other")
        throw refusal(404);
      const forward = made.get(documentId);
      return forwardStateSchema.parse({
        canForward: !forward,
        forward: forward
          ? {
              destination: forward.destination,
              forwardedAt: new Date(forward.forwardedAt).toISOString(),
            }
          : null,
      });
    },

    list(
      box: ForwardBox,
      page: number,
      readerRole: ForwardReaderRole = "FINANCE",
    ): ForwardList {
      if (box === "received") {
        const items = [
          ...receivedSamples.items,
          ...[...made.values()].map((forward) => ({
            ...forward,
            fileName: getExampleTriage(forward.documentId).fileName,
            fileAvailable: true,
          })),
        ]
          .filter((forward) => forward.destination === readerRole)
          .sort(
            (a, b) =>
              b.forwardedAt - a.forwardedAt ||
              b.documentId.localeCompare(a.documentId),
          );
        return {
          items: items.slice((page - 1) * 20, page * 20),
          page,
          totalPages: Math.ceil(items.length / 20),
        };
      }
      const items =
        page === 1
          ? [...made.values()].map((forward) => ({
              ...forward,
              fileName: getExampleTriage(forward.documentId).fileName,
              fileAvailable: true,
            }))
          : [];
      return { items, page, totalPages: made.size > 0 ? 1 : 0 };
    },

    download(documentId: string): Blob {
      const seeded = receivedSamples.items.find(
        (item) => item.documentId === documentId,
      );
      if (seeded) {
        if (!seeded.fileAvailable) throw refusal(410);
        return exampleDocumentBlob();
      }
      if (made.has(documentId)) return exampleDocumentBlob();
      throw refusal(404);
    },
  };
}
