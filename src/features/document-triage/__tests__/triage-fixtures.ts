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
