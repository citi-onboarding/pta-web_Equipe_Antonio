import { orderStatusSchema, type OrderStatus } from "../types/order";

export type OrderListFilters = {
  customer?: string;
  status?: OrderStatus;
  seller?: string;
  page: number;
};

function validCode(value: string | null, maxLength: number) {
  const code = value?.trim();
  return code && code.length <= maxLength ? code : undefined;
}

export function parseOrderListFilters(
  params: URLSearchParams,
  canFilterSeller: boolean,
): OrderListFilters {
  const customer = validCode(params.get("customer"), 64);
  const status = orderStatusSchema.safeParse(params.get("status")?.trim()).data;
  const seller = canFilterSeller
    ? validCode(params.get("seller"), 100)
    : undefined;
  const pageText = params.get("page")?.trim() ?? "";
  const page = /^[1-9]\d*$/.test(pageText) ? Number(pageText) : 1;

  const filters: OrderListFilters = { page: page <= 100000 ? page : 1 };
  if (customer) filters.customer = customer;
  if (status) filters.status = status;
  if (seller) filters.seller = seller;
  return filters;
}

export function orderListSearchParams(
  filters: OrderListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.customer) params.set("customer", filters.customer);
  if (filters.status) params.set("status", filters.status);
  if (filters.seller) params.set("seller", filters.seller);
  if (filters.page !== 1) params.set("page", String(filters.page));
  return params;
}
