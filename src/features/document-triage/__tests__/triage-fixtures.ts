/** Contract-shaped answers of the document triage routes. All data invented. */
export const apiOrigin = "http://localhost:3001";
export const triageUrl = `${apiOrigin}/api/v1/document-triage`;
export const triageId = "7f1c2a90-4b1e-4f6a-9c3d-2a8e5b7d1f04";

export const orderResult = {
  id: triageId,
  fileName: "Pedido de Compra 0412-2026 - Construtora Maracatu.pdf",
  createdAt: "2026-12-02T01:30:00.000Z",
  status: "classified",
  documentType: "order",
  reason: "O documento lista produtos, quantidades e um número de pedido.",
  customer: { code: "C0007", companyName: "Construtora Maracatu" },
  customerOptions: [],
  observations: [],
  steps: [
    { kind: "read_document", summary: "Li o documento" },
    { kind: "search_customer", summary: "Busquei o CNPJ no cadastro" },
    { kind: "conclude", summary: "Concluí que é um pedido" },
  ],
};

export const triageList = {
  items: [
    {
      id: orderResult.id,
      fileName: orderResult.fileName,
      createdAt: orderResult.createdAt,
      status: orderResult.status,
      documentType: orderResult.documentType,
      customer: orderResult.customer,
    },
  ],
  page: 1,
  totalPages: 1,
};

export const forwardsUrl = `${apiOrigin}/api/v1/document-forwards`;
export const problemBase = "https://node-boilerplate.dev/problems/";

/** An `other` triage as the server answers it once it carries a summary. */
export const otherResult = {
  id: "9c0d6f1e-3a52-4d8b-b1e7-6f4a2c8d3e10",
  fileName: "Comprovante de pagamento - exemplo.pdf",
  createdAt: "2026-12-09T13:00:00.000Z",
  status: "classified",
  documentType: "other",
  reason: "O documento é um comprovante de pagamento, sem itens de pedido.",
  customer: null,
  customerOptions: [],
  observations: [],
  steps: [
    { kind: "read_document", summary: "Li o documento" },
    { kind: "conclude", summary: "Concluí que não é pedido nem contrato" },
  ],
  forwarding: {
    summary:
      "Comprovante de pagamento de boleto.\nValor pago na data do vencimento.",
    suggestedDestination: "FINANCE",
  },
};

export const forwardedAnswer = {
  documentId: otherResult.id,
  destination: "FINANCE",
  summary: otherResult.forwarding.summary,
  forwardedAt: "2026-12-09T17:32:00.000Z",
  forwardedBy: { role: "SELLER" },
};

export const forwardedListItem = {
  documentId: otherResult.id,
  fileName: otherResult.fileName,
  destination: "FINANCE",
  summary: otherResult.forwarding.summary,
  forwardedAt: forwardedAnswer.forwardedAt,
  forwardedBy: { role: "SELLER" },
  fileAvailable: true,
};
