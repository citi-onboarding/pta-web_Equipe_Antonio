import type { DocumentTriageSummary } from "../types/document-triage";

/** The line above the title of both triage pages. */
export const triageEyebrow = "Documentos · leitura assistida";

const typeLabels = { order: "Pedido", contract: "Contrato", other: "Outro" };

export function documentTypeLabel(type: DocumentTriageSummary["documentType"]) {
  return type ? typeLabels[type] : "Tipo não identificado";
}

const statusHeadings = {
  unreadable: "Não foi possível ler este arquivo",
  failed: "A análise falhou. Envie o documento novamente.",
};

export function customerLabel(customer: DocumentTriageSummary["customer"]) {
  return customer
    ? `${customer.companyName} (${customer.code})`
    : "Cliente não identificado";
}

/** What the triage concluded, in one line. */
export function triageHeading(triage: DocumentTriageSummary) {
  if (triage.status !== "classified") return statusHeadings[triage.status];
  return `${documentTypeLabel(triage.documentType)} · ${customerLabel(triage.customer)}`;
}
