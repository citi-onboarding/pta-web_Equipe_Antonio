import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/shared/lib/api/create-client";
import { parseAbsolute } from "@/shared/lib/datetime";
import { ApiError } from "@/shared/lib/api/errors";
import { problemBase } from "../lib/order-problems";
import { approveOrder } from "./approve-order";
import { createOrder } from "./create-order";
import { createExampleFinance } from "./example-finance";
import { moveOrder } from "./example-history";
import { forwardOrder } from "./forward-order";
import { getFinanceQueue } from "./get-finance-queue";
import { rejectOrder } from "./reject-order";
import { getOrder } from "./get-order";
import { getImportLines } from "./get-import-lines";
import { checkExampleReview, reviewedImport } from "./example-import-review";
import { saveImportReview, type ImportReviewInput } from "./save-import-review";
import {
  exampleOrders,
  exampleSeller,
  examplePdfImport,
  examplePdfOrder,
  examplePdfOrderId,
  examplePdfProducts,
} from "./example-orders";
import { retryExample, submitExample } from "./example-sending";
import { createExampleStore } from "./example-store";
import { listOrders } from "./list-orders";
import type { OrderListFilters } from "../lib/order-list-filters";
import { retryOrder } from "./retry-order";
import { returnToDraft } from "./return-to-draft";
import { searchProducts } from "./search-products";
import { submitOrder, type SubmitOptions } from "./submit-order";
import { updateOrderItems } from "./update-order-items";
import {
  orderDetailSchema,
  orderReturnedSchema,
  orderSchema,
  productSearchSchema,
} from "../types/order";
import type {
  Order,
  OrderDetail,
  OrderList,
  OrderReturned,
  OrderStatus,
  OrderStatusChange,
  OrderSummary,
  Product,
  ProductSearch,
} from "../types/order";
import type {
  FinanceQueue,
  OrderAwaitingFinance,
  OrderRejected,
} from "../types/finance";
import type { OrderSent } from "../types/order-submission";

import type { OrderItemInput } from "./update-order-items";
import type { OrderImport } from "@/shared/lib/order-import";

export type OrderSource = {
  kind: "api" | "example";
  createDraft(
    customerCode: string,
    sampleCustomer?: { companyName: string; availableCents: number },
  ): Promise<Order>;
  getOrder(id: string): Promise<OrderDetail>;
  getImportLines(id: string, signal?: AbortSignal): Promise<OrderImport>;
  saveImportReview(id: string, review: ImportReviewInput): Promise<OrderImport>;
  listOrders(
    filters: OrderListFilters,
    signal?: AbortSignal,
  ): Promise<OrderList>;
  replaceItems(id: string, items: OrderItemInput[]): Promise<Order>;
  searchProducts(search: string): Promise<ProductSearch>;
  submit(id: string, options?: SubmitOptions): Promise<OrderSent>;
  retry(id: string): Promise<OrderSent>;
  returnToDraft(id: string): Promise<OrderReturned>;
  forward(id: string, justification: string): Promise<OrderAwaitingFinance>;
  financeQueue(signal?: AbortSignal): Promise<FinanceQueue>;
  approve(id: string, authorizedBy?: string): Promise<OrderSent>;
  reject(id: string, reason: string): Promise<OrderRejected>;
};

export function createApiOrderSource(client: ApiClient): OrderSource {
  return {
    kind: "api",
    createDraft: (customerCode) => createOrder(client, customerCode),
    getOrder: (id) => getOrder(client, id),
    getImportLines: (id, signal) => getImportLines(client, id, signal),
    saveImportReview: (id, review) => saveImportReview(client, id, review),
    listOrders: (filters, signal) => listOrders(client, filters, signal),
    replaceItems: (id, items) => updateOrderItems(client, id, items),
    searchProducts: (search) => searchProducts(client, search),
    submit: (id, options) => submitOrder(client, id, options),
    retry: (id) => retryOrder(client, id),
    returnToDraft: (id) => returnToDraft(client, id),
    forward: (id, justification) => forwardOrder(client, id, justification),
    financeQueue: (signal) => getFinanceQueue(client, signal),
    approve: (id, authorizedBy) => approveOrder(client, id, authorizedBy),
    reject: (id, reason) => rejectOrder(client, id, reason),
  };
}

const exampleProducts: Product[] = [
  {
    code: "EX-P-001",
    description: "Cabo de demonstração",
    unit: "M",
    listPriceCents: 1000,
  },
  {
    code: "EX-P-002",
    description: "Eletroduto de demonstração",
    unit: "UN",
    listPriceCents: 1890,
  },
  {
    code: "EX-P-003",
    description: "Disjuntor de demonstração",
    unit: "UN",
    listPriceCents: 4750,
  },
  ...examplePdfProducts,
];

function notFound(id: string) {
  return new ApiError("Example order was not found.", {
    status: 404,
    url: `api/v1/orders/${id}`,
    body: undefined,
  });
}

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

const examplePageSize = 20;
const exampleReturnableStatuses = new Set<OrderStatus>([
  "CREDIT_BLOCKED",
  "REJECTED",
  "SEND_ERROR",
  "SENDING",
]);
const exampleWriteSchema = orderDetailSchema.extend({
  credit: orderSchema.shape.credit,
});

export function createExampleOrderSource(
  cache: QueryClient,
  role: OrderStatusChange["changedBy"]["role"] = "SELLER",
): OrderSource {
  const store = createExampleStore(cache);
  const canRead = (seller: string) =>
    role === "MANAGER" ||
    role === "FINANCE" ||
    (role === "SELLER" && seller === exampleSeller);
  const read = (id: string) => {
    if (id === examplePdfOrderId) {
      if (!canRead(exampleSeller)) throw notFound(id);
      return (
        store.readDraft(id) ??
        store.addDraft(exampleWriteSchema.parse(examplePdfOrder))
      );
    }
    const seed = exampleOrders.find((entry) => entry.summary.id === id);
    if (seed) {
      if (!canRead(seed.summary.seller)) throw notFound(id);
      return store.readSeed(seed);
    }
    const order = store.draftIds().includes(id)
      ? store.readDraft(id)
      : undefined;
    if (!order || !canRead(exampleSeller)) throw notFound(id);
    return order;
  };
  const finance = createExampleFinance(role, store, read);
  const imported = (id: string) =>
    reviewedImport(
      examplePdfImport,
      read(id).items,
      store.readReview(examplePdfOrderId),
    );
  return {
    kind: "example",
    async createDraft(customerCode, customer) {
      const id = crypto.randomUUID();
      const order = exampleWriteSchema.parse({
        id,
        status: "DRAFT",
        customer: {
          code: customerCode,
          companyName: customer?.companyName ?? "Cliente de demonstração",
        },
        items: [],
        totalCents: 0,
        history: [
          {
            fromStatus: null,
            toStatus: "DRAFT",
            changedBy: { name: exampleSeller, role: "SELLER" },
            changedAt: new Date().toISOString(),
            note: null,
          },
        ],
        credit: {
          availableCents: customer?.availableCents ?? 3_200_000,
          exceedsCents: 0,
        },
        submissionEnabled: true,
      });
      return store.addDraft(order);
    },
    async getOrder(id) {
      const order = read(id);
      const canReturnToDraft =
        role === "SELLER" && exampleReturnableStatuses.has(order.status);
      return canReturnToDraft === order.canReturnToDraft
        ? order
        : { ...order, canReturnToDraft };
    },
    async getImportLines(id) {
      if (role !== "SELLER" && role !== "MANAGER") {
        throw new ApiError("Import lines are forbidden for this role.", {
          status: 403,
          url: `api/v1/orders/${id}/import-lines`,
          body: undefined,
        });
      }
      read(id);
      return id === examplePdfOrderId
        ? imported(id)
        : { orderId: id, lines: [], review: null };
    },
    async saveImportReview(id, review) {
      const url = `api/v1/orders/${id}/import-review`;
      const refuse = (status: number, type?: string) =>
        new ApiError("The sample review was refused.", {
          status,
          url,
          body: type ? { type: `${problemBase}${type}` } : undefined,
        });
      if (role !== "SELLER") throw refuse(403);
      const order = read(id);
      if (order.status !== "DRAFT") throw refuse(409, "order-not-draft");
      if (id !== examplePdfOrderId) throw refuse(404);
      checkExampleReview(examplePdfImport, order.items, review);
      store.writeReview(id, {
        ...review,
        reviewedAt: new Date().toISOString(),
      });
      return imported(id);
    },
    async listOrders({ customer, status, seller, page }) {
      if (role === "SELLER" && seller !== undefined) {
        throw new ApiError("Seller filter is forbidden for sellers.", {
          status: 400,
          url: "api/v1/orders",
          body: undefined,
        });
      }
      const rows = exampleOrders.map((seed): OrderSummary => {
        const {
          status,
          totalCents,
          erpOrderNumber = null,
        } = store.readSeed(seed);
        return { ...seed.summary, status, totalCents, erpOrderNumber };
      });
      for (const id of store.draftIds()) {
        const draft = store.readDraft(id);
        const firstChange = draft?.history[0];
        if (!draft || !firstChange) continue;
        const row: OrderSummary = {
          id,
          customer: draft.customer,
          status: draft.status,
          totalCents: draft.totalCents,
          seller: exampleSeller,
          createdAt: firstChange.changedAt,
          erpOrderNumber: draft.erpOrderNumber ?? null,
        };
        rows.push(row);
      }
      const matches = rows
        .filter(
          (row) =>
            canRead(row.seller) &&
            (customer === undefined || row.customer.code === customer) &&
            (status === undefined || row.status === status) &&
            (seller === undefined || row.seller === seller),
        )
        .sort(
          (left, right) =>
            parseAbsolute(right.createdAt) - parseAbsolute(left.createdAt),
        );
      const start = (page - 1) * examplePageSize;
      return {
        orders: matches.slice(start, start + examplePageSize),
        page,
        totalPages: Math.ceil(matches.length / examplePageSize),
      };
    },
    async replaceItems(id, items) {
      const previous = read(id);
      if (previous.status !== "DRAFT" || previous.credit === null) {
        throw new ApiError("Example order is not a draft.", {
          status: 409,
          url: `api/v1/orders/${id}/items`,
          body: {
            type: "https://node-boilerplate.dev/problems/order-not-draft",
          },
        });
      }
      const lines = items.map(({ productCode, quantity }) => {
        const product = exampleProducts.find(
          (item) => item.code === productCode,
        );
        if (!product) throw notFound(id);
        return {
          productCode,
          description: product.description,
          unit: product.unit,
          quantity,
          unitPriceCents: product.listPriceCents,
          subtotalCents: product.listPriceCents * quantity,
          needsReview: product.unit === "M",
        };
      });
      const totalCents = lines.reduce(
        (total, line) => total + line.subtotalCents,
        0,
      );
      const next = exampleWriteSchema.parse({
        ...previous,
        items: lines,
        totalCents,
        credit: {
          ...previous.credit,
          exceedsCents: Math.max(
            0,
            totalCents - previous.credit.availableCents,
          ),
        },
      });
      if (store.draftIds().includes(id)) return store.storeDraft(next);
      // A returned seed keeps its edits with the rest of the seed state.
      store.write(next);
      return next;
    },
    async submit(id, options) {
      const pdf = id === examplePdfOrderId ? imported(id) : undefined;
      return submitExample(
        read(id),
        { ...options, imported: pdf },
        store.write,
        store.nextNumber,
      );
    },
    async retry(id) {
      return retryExample(read(id), store.write, store.nextNumber);
    },
    async returnToDraft(id) {
      const url = `api/v1/orders/${id}/back-to-draft`;
      if (role !== "SELLER")
        throw new ApiError("Only the sample seller can return this order.", {
          status: 403,
          url,
          body: undefined,
        });
      const order = read(id);
      if (!exampleReturnableStatuses.has(order.status))
        throw new ApiError("The sample order is not returnable.", {
          status: 409,
          url,
          body: { type: `${problemBase}order-not-returnable` },
        });
      const note =
        order.status === "SENDING" || order.status === "SEND_ERROR"
          ? "Conferido no ERP: o pedido não está lá."
          : null;
      store.write({
        ...moveOrder(
          order,
          "DRAFT",
          { name: exampleSeller, role: "SELLER" },
          note,
        ),
        canReturnToDraft: false,
      });
      return orderReturnedSchema.parse({ status: "DRAFT" });
    },
    async forward(id, justification) {
      return finance.forward(id, justification);
    },
    async financeQueue() {
      return finance.financeQueue();
    },
    async approve(id, authorizedBy) {
      return finance.approve(id, authorizedBy);
    },
    async reject(id, reason) {
      return finance.reject(id, reason);
    },
    async searchProducts(search) {
      const text = normalize(search.trim());
      if (text.length < 2 || text.length > 100) {
        throw new ApiError("Search must have 2 to 100 characters.", {
          status: 400,
          url: "api/v1/products",
          body: undefined,
        });
      }
      return productSearchSchema.parse({
        products: exampleProducts.filter((product) =>
          normalize(`${product.code} ${product.description}`).includes(text),
        ),
      });
    },
  };
}
