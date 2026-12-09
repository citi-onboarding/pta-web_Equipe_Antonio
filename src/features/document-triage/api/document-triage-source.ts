import type { ApiClient } from "@/shared/lib/api/create-client";

import { createExampleForwards } from "../lib/example-document-forwards";
import {
  createExampleOrderDraft,
  getExampleDocument,
  getExampleTriage,
  listExampleTriages,
  uploadExampleDocument,
} from "../lib/example-document-triage";
import type {
  DocumentForward,
  ForwardBox,
  ForwardDestination,
  ForwardList,
  ForwardReaderRole,
  ForwardState,
} from "../types/document-forward";
import type {
  DocumentTriageList,
  DocumentTriageResult,
} from "../types/document-triage";
import type { OrderImport } from "@/shared/lib/order-import";
import { createOrderDraft } from "./create-order-draft";
import { downloadDocument } from "./download-document";
import { downloadForwardedDocument } from "./download-forwarded-document";
import { forwardDocument } from "./forward-document";
import { getForwardState } from "./get-forward-state";
import { getTriage } from "./get-triage";
import { listForwards } from "./list-forwards";
import { listTriages } from "./list-triages";
import { uploadDocument } from "./upload-document";

/** Where triages come from (VITE_TRIAGE_SOURCE). */
export type DocumentTriageSource = {
  kind: "api" | "example";
  upload(file: File): Promise<DocumentTriageResult>;
  list(page: number, signal?: AbortSignal): Promise<DocumentTriageList>;
  get(id: string, signal?: AbortSignal): Promise<DocumentTriageResult>;
  download(id: string): Promise<Blob>;
  createOrderDraft(id: string): Promise<OrderImport>;
  /** Records the forward the uploader confirmed (S3-18). */
  forwardDocument(
    documentId: string,
    destination: ForwardDestination,
  ): Promise<DocumentForward>;
  getForwardState(
    documentId: string,
    signal?: AbortSignal,
  ): Promise<ForwardState>;
  listForwards(
    box: ForwardBox,
    page: number,
    signal?: AbortSignal,
    readerRole?: ForwardReaderRole,
  ): Promise<ForwardList>;
  downloadForwarded(documentId: string): Promise<Blob>;
};

/** Real triages from the portal API, sent with the client's session token. */
export function createApiDocumentTriageSource(
  client: ApiClient,
): DocumentTriageSource {
  return {
    kind: "api",
    upload: (file) => uploadDocument(client, file),
    list: (page, signal) => listTriages(client, page, signal),
    get: (id, signal) => getTriage(client, id, signal),
    download: (id) => downloadDocument(client, id),
    createOrderDraft: (id) => createOrderDraft(client, id),
    forwardDocument: (documentId, destination) =>
      forwardDocument(client, documentId, destination),
    getForwardState: (documentId, signal) =>
      getForwardState(client, documentId, signal),
    listForwards: (box, page, signal) =>
      listForwards(client, box, page, signal),
    downloadForwarded: (documentId) =>
      downloadForwardedDocument(client, documentId),
  };
}

/**
 * Invented triages, shown with the sample-data notice. Nothing is sent or kept:
 * every upload leads to the same sample order, after a delay.
 */
export function createExampleDocumentTriageSource({
  delayMs = 800,
}: { delayMs?: number } = {}): DocumentTriageSource {
  const forwards = createExampleForwards();
  return {
    kind: "example",
    upload: () => uploadExampleDocument(delayMs),
    list: async (page) => listExampleTriages(page),
    get: async (id) => getExampleTriage(id),
    download: async (id) => getExampleDocument(id),
    createOrderDraft: async (id) => createExampleOrderDraft(id),
    forwardDocument: async (documentId, destination) =>
      forwards.forward(documentId, destination),
    getForwardState: async (documentId) => forwards.state(documentId),
    listForwards: async (box, page, _signal, readerRole) =>
      forwards.list(box, page, readerRole),
    downloadForwarded: async (documentId) => forwards.download(documentId),
  };
}
