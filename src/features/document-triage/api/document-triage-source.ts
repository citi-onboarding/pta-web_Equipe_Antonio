import type { ApiClient } from "@/shared/lib/api/create-client";

import { createExampleContractProposals } from "../lib/example-contract-proposals";
import {
  createExampleOrderDraft,
  getExampleDocument,
  getExampleTriage,
  listExampleTriages,
  uploadExampleDocument,
} from "../lib/example-document-triage";
import type {
  ConfirmContractBody,
  ConfirmedContract,
  ContractProposal,
} from "../types/contract-proposal";
import type {
  DocumentTriageList,
  DocumentTriageResult,
} from "../types/document-triage";
import type { OrderImport } from "@/shared/lib/order-import";
import { confirmContractProposal } from "./confirm-contract-proposal";
import { createContractProposal } from "./create-contract-proposal";
import { createOrderDraft } from "./create-order-draft";
import { discardContractProposal } from "./discard-contract-proposal";
import { downloadDocument } from "./download-document";
import { getContractProposal } from "./get-contract-proposal";
import { getTriage } from "./get-triage";
import { listTriages } from "./list-triages";
import { uploadDocument } from "./upload-document";

/** Where triages and their contract proposals come from (VITE_TRIAGE_SOURCE). */
export type DocumentTriageSource = {
  kind: "api" | "example";
  upload(file: File): Promise<DocumentTriageResult>;
  list(page: number, signal?: AbortSignal): Promise<DocumentTriageList>;
  get(id: string, signal?: AbortSignal): Promise<DocumentTriageResult>;
  download(id: string): Promise<Blob>;
  createOrderDraft(id: string): Promise<OrderImport>;
  proposeContract(triageId: string): Promise<ContractProposal>;
  getContractProposal(
    id: string,
    signal?: AbortSignal,
  ): Promise<ContractProposal>;
  confirmContractProposal(
    id: string,
    body: ConfirmContractBody,
  ): Promise<ConfirmedContract>;
  discardContractProposal(id: string): Promise<void>;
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
    proposeContract: (triageId) => createContractProposal(client, triageId),
    getContractProposal: (id, signal) =>
      getContractProposal(client, id, signal),
    confirmContractProposal: (id, body) =>
      confirmContractProposal(client, id, body),
    discardContractProposal: (id) => discardContractProposal(client, id),
  };
}

/**
 * Invented triages, shown with the sample-data notice. Nothing is sent or kept:
 * every upload leads to the same sample order, after a delay. The sample
 * contract proposal follows the API's rules and keeps its decision in this
 * source only.
 */
export function createExampleDocumentTriageSource({
  delayMs = 800,
}: { delayMs?: number } = {}): DocumentTriageSource {
  const proposals = createExampleContractProposals(delayMs);
  return {
    kind: "example",
    upload: () => uploadExampleDocument(delayMs),
    list: async (page) => listExampleTriages(page),
    get: async (id) => getExampleTriage(id),
    download: async (id) => getExampleDocument(id),
    createOrderDraft: async (id) => createExampleOrderDraft(id),
    proposeContract: (triageId) => proposals.propose(triageId),
    getContractProposal: (id) => proposals.get(id),
    confirmContractProposal: (id, body) => proposals.confirm(id, body),
    discardContractProposal: (id) => proposals.discard(id),
  };
}
