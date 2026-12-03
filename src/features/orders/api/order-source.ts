import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";
import { createOrder } from "./create-order";
import { getOrder } from "./get-order";
import { searchProducts } from "./search-products";
import { updateOrderItems } from "./update-order-items";
import { orderSchema, productSearchSchema } from "../types/order";
import type { Order, Product, ProductSearch } from "../types/order";

import type { OrderItemInput } from "./update-order-items";

export type OrderSource = {
  kind: "api" | "example";
  createDraft(
    customerCode: string,
    sampleCustomer?: { companyName: string; availableCents: number },
  ): Promise<Order>;
  getOrder(id: string): Promise<Order>;
  replaceItems(id: string, items: OrderItemInput[]): Promise<Order>;
  searchProducts(search: string): Promise<ProductSearch>;
};

export function createApiOrderSource(client: ApiClient): OrderSource {
  return {
    kind: "api",
    createDraft: (customerCode) => createOrder(client, customerCode),
    getOrder: (id) => getOrder(client, id),
    replaceItems: (id, items) => updateOrderItems(client, id, items),
    searchProducts: (search) => searchProducts(client, search),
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

export function createExampleOrderSource(cache: QueryClient): OrderSource {
  const key = (id: string) => ["orders", "example", id];
  // Sample drafts live only in this cache: keep them for the whole tab.
  cache.setQueryDefaults(["orders", "example"], { gcTime: Infinity });
  const read = (id: string) => {
    const order = cache.getQueryData<Order>(key(id));
    if (!order) throw notFound(id);
    return order;
  };
  return {
    kind: "example",
    async createDraft(customerCode, customer) {
      const id = crypto.randomUUID();
      const order = orderSchema.parse({
        id,
        status: "DRAFT",
        customer: {
          code: customerCode,
          companyName: customer?.companyName ?? "Cliente de demonstração",
        },
        items: [],
        totalCents: 0,
        credit: {
          availableCents: customer?.availableCents ?? 3_200_000,
          exceedsCents: 0,
        },
      });
      cache.setQueryData(key(id), order);
      return order;
    },
    async getOrder(id) {
      return read(id);
    },
    async replaceItems(id, items) {
      const previous = read(id);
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
      const next = orderSchema.parse({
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
      cache.setQueryData(key(id), next);
      return next;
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
