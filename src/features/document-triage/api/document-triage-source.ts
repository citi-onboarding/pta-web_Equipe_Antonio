import type { ApiClient } from "@/shared/lib/api/create-client";

import {
  createExampleOrderDraft,
  getExampleDocument,
  getExampleTriage,
  listExampleTriages,
  uploadExampleDocument,
} from "../lib/example-document-triage";
import type {
  DocumentTriageList,
  DocumentTriageResult,
} from "../types/document-triage";
import type { OrderImport } from "@/shared/lib/order-import";
import { createOrderDraft } from "./create-order-draft";
import { downloadDocument } from "./download-document";
import { getTriage } from "./get-triage";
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
  };
}

/**
 * Invented triages, shown with the sample-data notice. Nothing is sent or kept:
 * every upload leads to the same sample order, after a delay.
 */
export function createExampleDocumentTriageSource({
  delayMs = 800,
}: { delayMs?: number } = {}): DocumentTriageSource {
  return {
    kind: "example",
    upload: () => uploadExampleDocument(delayMs),
    list: async (page) => listExampleTriages(page),
    get: async (id) => getExampleTriage(id),
    download: async (id) => getExampleDocument(id),
    createOrderDraft: async (id) => createExampleOrderDraft(id),
  };
}
