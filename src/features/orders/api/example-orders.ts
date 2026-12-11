import { orderImportSchema } from "@/shared/lib/order-import";

import type {
  OrderDetail,
  OrderStatusChange,
  OrderSummary,
  Product,
} from "../types/order";

export const exampleSeller = "Marina Teixeira";

// The available credit of the sample orders, and the credit limit of each
// sample customer (EX-C-9005, EX-C-9007 and EX-C-9999 in the sample customer
// records). The finance queue reads the limits to apply the approval ceiling.
const sampleAvailableCents = 3_200_000;
export const exampleDefaultCreditLimitCents = 6_000_000;
export const exampleCreditLimits: Record<string, number> = {
  "EX-C-9005": exampleDefaultCreditLimitCents,
  "EX-C-9007": 6_000_000,
  "EX-C-9999": 3_200_000,
  "EX-C-9012": 10_000_000,
};

const pdfPrices = [4490, 1890, 3200, 2500, 5900, 8700, 1300, 1000, 1200];
const pdfQuantities = [2, 3, 1, 4, 1, 2, 5, 10, 8];
export const examplePdfOrderId = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d101";
export const examplePdfProducts: Product[] = pdfPrices.map((price, index) => ({
  code: `EX-P-0${index + 11}`,
  description: `Produto de exemplo ${index + 1}`,
  unit: index >= 7 ? "M" : "UN",
  listPriceCents: price,
}));
const examplePdfItems = examplePdfProducts.map((product, index) => ({
  productCode: product.code,
  description: product.description,
  unit: product.unit,
  quantity: pdfQuantities[index],
  unitPriceCents: product.listPriceCents,
  subtotalCents: product.listPriceCents * pdfQuantities[index],
  needsReview: index >= 7,
}));
export const examplePdfOrder: OrderDetail = {
  id: examplePdfOrderId,
  status: "DRAFT",
  customer: { code: "EX-C-9100", companyName: "Construtora Maracatu" },
  items: examplePdfItems,
  totalCents: examplePdfItems.reduce(
    (total, item) => total + item.subtotalCents,
    0,
  ),
  credit: { availableCents: sampleAvailableCents, exceedsCents: 0 },
  history: [
    {
      fromStatus: null,
      toStatus: "DRAFT",
      changedBy: { name: exampleSeller, role: "SELLER" },
      changedAt: "2026-12-08T09:00:00.000Z",
      note: null,
    },
  ],
  submissionEnabled: true,
  canReturnToDraft: false,
};
const undecided = { decision: null, decidedProductCode: null };
export const examplePdfImport = orderImportSchema.parse({
  orderId: examplePdfOrderId,
  review: null,
  lines: [
    ...examplePdfProducts.map((product, index) => ({
      lineNumber: index + 1,
      printedText: product.description,
      productCode: product.code,
      quantity: pdfQuantities[index],
      unit: product.unit,
      erpUnitPriceCents: product.listPriceCents,
      printedUnitPriceCents:
        index === 0
          ? 4100
          : index === 7
            ? 900
            : index === 2 || index === 8
              ? null
              : product.listPriceCents,
      status: index >= 7 ? "needs_review" : "matched",
      ...undecided,
    })),
    {
      lineNumber: 10,
      printedText: "Peça sem correspondência no catálogo",
      productCode: null,
      quantity: 1,
      unit: "UN",
      erpUnitPriceCents: null,
      printedUnitPriceCents: 1500,
      status: "not_found",
      ...undecided,
    },
  ],
});

function seed(
  summary: OrderSummary,
  history: OrderStatusChange[],
  availableCents = sampleAvailableCents,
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
