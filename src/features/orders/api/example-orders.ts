import type {
  OrderDetail,
  OrderStatusChange,
  OrderSummary,
} from "../types/order";

export const exampleSeller = "Marina Teixeira";

// The available credit of the sample customers (EX-C-9005, EX-C-9007 and
// EX-C-9999 in the sample customer records).
export const exampleDefaultCreditLimitCents = 6_000_000;
export const exampleCreditLimits: Record<string, number> = {
  "EX-C-9005": exampleDefaultCreditLimitCents,
  "EX-C-9007": 6_000_000,
  "EX-C-9999": 3_200_000,
  "EX-C-9012": 10_000_000,
};

function seed(
  summary: OrderSummary,
  history: OrderStatusChange[],
  availableCents = 3_200_000,
) {
  const { id, customer, status, totalCents, erpOrderNumber } = summary;
  const detail: OrderDetail = {
    id,
    customer,
    status,
    totalCents,
    erpOrderNumber,
    items: [
      {
        productCode: "EX-P-001",
        description: "Cabo de demonstração",
        unit: "M",
        quantity: totalCents / 1000,
        unitPriceCents: 1000,
        subtotalCents: totalCents,
        needsReview: true,
      },
    ],
    // The excess follows the total, as the server computes it.
    credit: {
      availableCents,
      exceedsCents: Math.max(0, totalCents - availableCents),
    },
    history,
    // Sample orders always demonstrate sending; nothing reaches the ERP.
    submissionEnabled: true,
    canReturnToDraft: false,
  };
  return { summary, detail };
}

export const exampleOrders = [
  seed(
    {
      id: "1a3ae241-de8f-4973-8f2d-20e6ecebe001",
      customer: { code: "EX-C-9005", companyName: "Oficina Cambará Ltda" },
      seller: exampleSeller,
      status: "SENT",
      createdAt: "2026-12-02T17:10:00.000Z",
      totalCents: 72000,
      erpOrderNumber: 70001,
    },
    [
      {
        fromStatus: "SENDING",
        toStatus: "SENT",
        changedBy: { name: exampleSeller, role: "SELLER" },
        changedAt: "2026-12-02T17:12:00.000Z",
        note: null,
      },
    ],
  ),
  seed(
    {
      id: "1a3ae241-de8f-4973-8f2d-20e6ecebe002",
      customer: { code: "EX-C-9007", companyName: "Elétrica Zimbro Ltda" },
      seller: exampleSeller,
      status: "AWAITING_FINANCE",
      createdAt: "2026-12-01T16:55:00.000Z",
      // Above the available credit, which is why it went to finance.
      totalCents: 3_380_000,
      erpOrderNumber: null,
    },
    [
      {
        fromStatus: "DRAFT",
        toStatus: "CREDIT_BLOCKED",
        changedBy: { name: exampleSeller, role: "SELLER" },
        changedAt: "2026-12-01T17:00:00.000Z",
        note: null,
      },
      {
        fromStatus: "CREDIT_BLOCKED",
        toStatus: "AWAITING_FINANCE",
        changedBy: { name: exampleSeller, role: "SELLER" },
        changedAt: "2026-12-01T17:10:00.000Z",
        note: "Análise de crédito solicitada.",
      },
    ],
  ),
  seed(
    {
      id: "1a3ae241-de8f-4973-8f2d-20e6ecebe003",
      customer: { code: "EX-C-9999", companyName: "Comércio Bacurau Ltda" },
      seller: "Nilo Serafim",
      status: "SEND_ERROR",
      createdAt: "2026-11-30T15:00:00.000Z",
      totalCents: 54000,
      erpOrderNumber: null,
    },
    [
      {
        fromStatus: "SENDING",
        toStatus: "SEND_ERROR",
        changedBy: { name: "Nilo Serafim", role: "SELLER" },
        changedAt: "2026-11-30T15:05:00.000Z",
        note: null,
      },
    ],
  ),
  seed(
    {
      id: "1a3ae241-de8f-4973-8f2d-20e6ecebe004",
      customer: { code: "EX-C-9012", companyName: "Materiais Ipê Ltda" },
      seller: exampleSeller,
      status: "AWAITING_FINANCE",
      createdAt: "2026-12-01T18:00:00.000Z",
      totalCents: 6_000_000,
      erpOrderNumber: null,
    },
    [
      {
        fromStatus: "DRAFT",
        toStatus: "CREDIT_BLOCKED",
        changedBy: { name: exampleSeller, role: "SELLER" },
        changedAt: "2026-12-01T18:05:00.000Z",
        note: null,
      },
      {
        fromStatus: "CREDIT_BLOCKED",
        toStatus: "AWAITING_FINANCE",
        changedBy: { name: exampleSeller, role: "SELLER" },
        changedAt: "2026-12-01T18:10:00.000Z",
        note: "Solicitação de revisão do limite.",
      },
    ],
    2_800_000,
  ),
];
