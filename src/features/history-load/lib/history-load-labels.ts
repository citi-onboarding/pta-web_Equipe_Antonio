import type { HistoryLoadAction } from "../types/history-load";

/**
 * Portuguese names of the fixed reason codes of the history preparation
 * (pta-back `analysis/clean-history.py`). A code added later is shown as is.
 */
const REASONS: Record<string, string> = {
  customer_unmatched: "Cliente sem correspondência",
  seller_unmatched: "Vendedor sem correspondência",
  product_conflict: "Produto em conflito",
  product_ambiguous: "Produto ambíguo",
  product_from_description: "Produto identificado pela descrição",
  order_number_missing: "Pedido sem número",
  invalid_order_item: "Item de pedido inválido",
  order_status_conflict: "Status do pedido em conflito",
  total_row: "Linha de total",
  duplicate_item: "Item repetido",
  duplicate_customer: "Cliente repetido",
  duplicate_title: "Título repetido",
  customer_name_different: "Nome do cliente diferente do ERP",
  customer_from_order: "Cliente identificado pelo pedido",
  customer_from_cross_reference:
    "Cliente identificado pela planilha de clientes",
  customer_code_format: "Código do cliente em outro formato",
  date_format: "Data em outro formato",
  quantity_format: "Quantidade em outro formato",
  numeric_price_residue: "Preço com resíduo de arredondamento",
  money_format: "Valor em outro formato",
  installment_format: "Parcela em outro formato",
  status_format: "Status em outro formato",
  status_from_payment: "Status ajustado pelo pagamento",
  status_ambiguous: "Status ambíguo",
  reversal_unresolved: "Estorno sem decisão",
  title_conflict: "Título em conflito",
  invalid_receivable: "Título inválido",
  erp_cutoff: "Título a partir de 01/10/2026 (fica com o ERP)",
};

const ACTIONS: Record<HistoryLoadAction, string> = {
  corrected: "Corrigida",
  discarded: "Descartada",
  pending: "Pendente",
};

export function reasonLabel(code: string): string {
  return Object.hasOwn(REASONS, code) ? (REASONS[code] ?? code) : code;
}

export function actionLabel(action: HistoryLoadAction): string {
  return ACTIONS[action];
}
