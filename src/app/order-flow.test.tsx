import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { portalRoutes } from "./router";
import { PortalClientsContext } from "./session/portal-clients";

const modes = vi.hoisted(() => ({
  orders: "api" as "api" | "example",
  customers: "api" as "api" | "example",
}));
vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_ORDERS_SOURCE() {
        return modes.orders;
      },
      get VITE_CUSTOMER_LOOKUP_SOURCE() {
        return modes.customers;
      },
    },
  };
});

const origin = "http://localhost:3001";
const id = "0f104afd-213b-4d73-a857-d24f8c047f7a";
const customer = {
  code: "C0007",
  companyName: "Customer Seven",
  cnpj: "12345678000190",
  city: "Recife",
  state: "PE",
  seller: "Seller One",
  status: "ATIVO",
  segment: "Construção",
  access: "FULL",
  titles: [],
  creditLimitCents: 5_000_000,
  openCents: 3_000_000,
  overdueCents: 0,
  availableCents: 2_000_000,
  overdueReceivables: [],
  newOrder: { allowed: true, reasons: [] },
  asOf: "2026-12-02",
  dataAsOf: "2026-12-02T13:00:00.000Z",
};
const product = {
  code: "P00012",
  description: "Cabo de teste",
  unit: "M",
  listPriceCents: 1890,
};
const other = {
  code: "P00031",
  description: "Disjuntor de teste",
  unit: "UN",
  listPriceCents: 5000,
};
type Item = {
  productCode: string;
  description: string;
  unit: string;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
  needsReview: boolean;
};
function order(items: Item[] = [], availableCents = 2_000_000) {
  const totalCents = items.reduce((sum, item) => sum + item.subtotalCents, 0);
  return {
    id,
    status: "DRAFT",
    customer: { code: customer.code, companyName: customer.companyName },
    items,
    totalCents,
    history: [],
    credit: {
      availableCents,
      exceedsCents: Math.max(0, totalCents - availableCents),
    },
  };
}
function item(quantity: number, selected = product): Item {
  return {
    productCode: selected.code,
    description: selected.description,
    unit: selected.unit,
    quantity,
    unitPriceCents: selected.listPriceCents,
    subtotalCents: quantity * selected.listPriceCents,
    needsReview: selected.unit === "M",
  };
}

/** The add quantity starts at 1, so a test replaces it instead of typing after it. */
async function typeAddQuantity(value: string) {
  const field = screen.getByRole("spinbutton", {
    name: "Quantidade para adicionar",
  });
  await userEvent.clear(field);
  await userEvent.type(field, value);
}

function renderPortal(
  role: "SELLER" | "MANAGER" | "FINANCE" | "ADMIN" | null,
  path: string,
) {
  const cache = createQueryClient();
  if (role) {
    cache.setQueryData(sessionQueryKey, {
      id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
      email: "seller@example.test",
      role,
    });
    writeSessionToken("seller-token");
  }
  const clients = {
    publicClient: createApiClient({ baseUrl: origin }),
    protectedClient: createApiClient({
      baseUrl: origin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  };
  const router = createMemoryRouter(portalRoutes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={cache}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return { router, cache };
}

afterEach(() => {
  onlineManager.setOnline(true);
  sessionStorage.clear();
  modes.orders = "api";
  modes.customers = "api";
});

describe("order flow", () => {
  it("creates one draft from an eligible seller record and opens its address", async () => {
    const posts: unknown[] = [];
    server.use(
      http.get(`${origin}/api/v1/customers/C0007`, () =>
        HttpResponse.json(customer),
      ),
      http.post(`${origin}/api/v1/orders`, async ({ request }) => {
        posts.push(await request.json());
        return HttpResponse.json(order(), { status: 201 });
      }),
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(order())),
    );
    const { router } = renderPortal("SELLER", "/clientes/C0007");
    const create = await screen.findByRole("button", { name: "+ Novo pedido" });
    expect(create).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.click(create);
    expect(
      await screen.findByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe(`/pedidos/${id}`);
    expect(posts).toEqual([{ customerCode: "C0007" }]);
  });

  it("sends one creation request when New order is activated twice", async () => {
    let posts = 0;
    let answer!: () => void;
    const held = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.get(`${origin}/api/v1/customers/C0007`, () =>
        HttpResponse.json(customer),
      ),
      http.post(`${origin}/api/v1/orders`, async () => {
        posts += 1;
        await held;
        return HttpResponse.json(order(), { status: 201 });
      }),
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(order())),
    );
    renderPortal("SELLER", "/clientes/C0007");
    const create = await screen.findByRole("button", { name: "+ Novo pedido" });
    await userEvent.click(create);
    await userEvent.click(create);
    answer();
    expect(
      await screen.findByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    expect(posts).toBe(1);
  });

  it("restores a server draft on a direct visit and shows credit next to its total", async () => {
    const reads: string[] = [];
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, ({ request }) => {
        reads.push(request.url);
        return HttpResponse.json(order([item(40)]));
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    const main = screen.getByRole("main");
    expect(
      await within(main).findByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    expect(main).toHaveTextContent("R$ 756,00");
    expect(main).toHaveTextContent("Disponível: R$ 20.000,00");
    expect(main).toHaveTextContent("Para revisão");
    expect(
      within(main).getByRole("link", {
        name: "Voltar para Ficha do cliente",
      }),
    ).toHaveAttribute("href", "/clientes/C0007");
    expect(reads).toHaveLength(1);
  });

  it("searches, adds, sums and changes a product with code and quantity only", async () => {
    const history = [
      {
        fromStatus: null,
        toStatus: "DRAFT",
        changedBy: { name: null, role: "SELLER" },
        changedAt: "2026-12-01T17:00:00.000Z",
        note: null,
      },
    ];
    let current = order();
    const writes: unknown[] = [];
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json({ ...current, history }),
      ),
      http.get(`${origin}/api/v1/products`, () =>
        HttpResponse.json({ products: [product, other] }),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
        const body = (await request.json()) as {
          items: { productCode: string; quantity: number }[];
        };
        writes.push(body);
        current = order(
          body.items.map((entry) =>
            item(
              entry.quantity,
              entry.productCode === other.code ? other : product,
            ),
          ),
        );
        return HttpResponse.json({ ...current, history: undefined });
      }),
    );
    const { cache } = renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    expect(await screen.findByText("Cabo de teste")).toBeVisible();
    expect(screen.getByText("R$ 18,90")).toBeVisible();
    await typeAddQuantity("40");
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar Cabo de teste" }),
    );
    expect(await screen.findAllByText("R$ 756,00")).toHaveLength(2);
    expect(cache.getQueryData(["orders", "api", id])).toMatchObject({
      history,
    });
    expect(writes).toEqual([
      { items: [{ productCode: "P00012", quantity: 40 }] },
    ]);
    expect(screen.getByText("Para revisão")).toBeVisible();
    const addQuantity = screen.getByRole("spinbutton", {
      name: "Quantidade para adicionar",
    });
    await userEvent.clear(addQuantity);
    await userEvent.type(addQuantity, "2");
    await userEvent.click(
      screen.getByRole("button", {
        name: "Adicionado: Cabo de teste. Adicionar mais",
      }),
    );
    expect(await screen.findAllByText("R$ 793,80")).toHaveLength(2);
    expect(writes).toEqual([
      { items: [{ productCode: "P00012", quantity: 40 }] },
      { items: [{ productCode: "P00012", quantity: 42 }] },
    ]);
    const editQuantity = screen.getByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(editQuantity);
    await userEvent.type(editQuantity, "1");
    await userEvent.tab();
    expect(await screen.findAllByText("R$ 18,90")).toHaveLength(3);
    const remove = screen.getByRole("button", {
      name: "Remover item: Cabo de teste",
    });
    // The visible text is generic; the accessible name names the product.
    expect(remove).toHaveTextContent(/^Remover item$/);
    await userEvent.click(remove);
    expect(await screen.findByText("Nenhum item no pedido.")).toBeVisible();
    expect(writes.at(-1)).toEqual({ items: [] });
  });

  it("sends one replacement when Add is activated twice while saving", async () => {
    const writes: unknown[] = [];
    let answer!: () => void;
    const held = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(order())),
      http.get(`${origin}/api/v1/products`, () =>
        HttpResponse.json({ products: [product] }),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
        writes.push(await request.json());
        await held;
        return HttpResponse.json(order([item(40)]));
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    await screen.findByText("Cabo de teste");
    await typeAddQuantity("40");
    const add = screen.getByRole("button", { name: "Adicionar Cabo de teste" });
    await userEvent.click(add);
    await userEvent.click(add);
    answer();
    expect(await screen.findAllByText("R$ 756,00")).toHaveLength(2);
    expect(writes).toEqual([
      { items: [{ productCode: "P00012", quantity: 40 }] },
    ]);
  });

  it("keeps a confirmed replacement when an older read answers later", async () => {
    let current = order();
    const writes: unknown[] = [];
    let reads = 0;
    let answerLateRead!: () => void;
    const lateRead = new Promise<void>((resolve) => (answerLateRead = resolve));
    let lateAnswered = false;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, async () => {
        reads += 1;
        const snapshot = current;
        if (reads === 2) {
          await lateRead;
          lateAnswered = true;
        }
        return HttpResponse.json(snapshot);
      }),
      http.get(`${origin}/api/v1/products`, () =>
        HttpResponse.json({ products: [product, other] }),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
        const body = (await request.json()) as {
          items: { productCode: string; quantity: number }[];
        };
        writes.push(body);
        current = order(
          body.items.map((entry) =>
            item(
              entry.quantity,
              entry.productCode === other.code ? other : product,
            ),
          ),
        );
        return HttpResponse.json(current);
      }),
    );
    const { cache } = renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    // A reconnection reads the draft again in the background.
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await waitFor(() => expect(reads).toBe(2));
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    await screen.findByText("Cabo de teste");
    await typeAddQuantity("40");
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar Cabo de teste" }),
    );
    const summary = screen.getByRole("region", { name: "Resumo do pedido" });
    await waitFor(() => expect(summary).toHaveTextContent("R$ 756,00"));
    answerLateRead();
    // The late read has answered and the client has dealt with it.
    await waitFor(() => expect(lateAnswered).toBe(true));
    await waitFor(() => expect(cache.isFetching()).toBe(0));
    expect(summary).toHaveTextContent("R$ 756,00");
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar Disjuntor de teste" }),
    );
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1]).toEqual({
      items: [
        { productCode: "P00012", quantity: 40 },
        { productCode: "P00031", quantity: 40 },
      ],
    });
  });

  it("rejects invalid input and the 51st distinct line without writing", async () => {
    const fifty = Array.from({ length: 50 }, (_, index) => ({
      productCode: `PX${index}`,
      description: `Test item ${index}`,
      unit: "UN",
      quantity: 1,
      unitPriceCents: 100,
      subtotalCents: 100,
      needsReview: false,
    }));
    let writes = 0;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json(order(fifty)),
      ),
      http.get(`${origin}/api/v1/products`, () =>
        HttpResponse.json({ products: [product] }),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, () => {
        writes += 1;
        return HttpResponse.json(order(fifty));
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    await screen.findByText("Cabo de teste");
    const quantity = screen.getByRole("spinbutton", {
      name: "Quantidade para adicionar",
    });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "0");
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar Cabo de teste" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("quantidade inteira");
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "1");
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar Cabo de teste" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Um pedido tem até 50 itens",
    );
    expect(writes).toBe(0);
  });

  it("updates the over-limit warning when the confirmed total crosses credit", async () => {
    let current = order([item(40)], 75_600);
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(current)),
      http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
        const body = (await request.json()) as {
          items: { quantity: number }[];
        };
        current = order([item(body.items[0].quantity)], 75_600);
        return HttpResponse.json(current);
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    expect(
      screen.queryByText("Acima do limite disponível"),
    ).not.toBeInTheDocument();
    const quantity = screen.getByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "41");
    await userEvent.tab();
    expect(await screen.findByText("Acima do limite disponível")).toBeVisible();
    expect(screen.getByText("Disponível:").parentElement).toHaveTextContent(
      "R$ 756,00",
    );
    const updatedQuantity = screen.getByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(updatedQuantity);
    await userEvent.type(updatedQuantity, "40");
    await userEvent.tab();
    expect(await screen.findAllByText("R$ 756,00")).toHaveLength(3);
    expect(
      screen.queryByText("Acima do limite disponível"),
    ).not.toBeInTheDocument();
  });

  it("shows a labelled example and keeps its draft only while the tab cache lives", async () => {
    modes.orders = "example";
    modes.customers = "example";
    let orderRequests = 0;
    server.use(
      http.all(`${origin}/api/v1/orders*`, () => {
        orderRequests += 1;
        return HttpResponse.error();
      }),
    );
    const { router } = renderPortal("SELLER", "/clientes/EX-C-9005");
    await userEvent.click(
      await screen.findByRole("button", { name: "+ Novo pedido" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    expect(screen.getByRole("note")).toHaveTextContent("Dados de exemplo");
    const savedPath = router.state.location.pathname;
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    await screen.findByText("Cabo de demonstração");
    await typeAddQuantity("2");
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar Cabo de demonstração" }),
    );
    expect(await screen.findAllByText("R$ 20,00")).toHaveLength(2);
    await router.navigate("/clientes/EX-C-9005");
    await router.navigate(savedPath);
    expect(await screen.findAllByText("R$ 20,00")).toHaveLength(2);
    expect(orderRequests).toBe(0);
  });

  it.each([409, 422, 503])(
    "keeps the confirmed draft after a %i PUT and never retries it",
    async (status) => {
      let writes = 0;
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, () =>
          HttpResponse.json(order()),
        ),
        http.get(`${origin}/api/v1/products`, () =>
          HttpResponse.json({ products: [product] }),
        ),
        http.put(`${origin}/api/v1/orders/:id/items`, () => {
          writes += 1;
          return HttpResponse.json({}, { status });
        }),
      );
      renderPortal("SELLER", `/pedidos/${id}`);
      await screen.findByRole("heading", { name: "Pedido em montagem" });
      await userEvent.type(
        screen.getByRole("searchbox", { name: "Buscar produto" }),
        "cabo",
      );
      await screen.findByText("Cabo de teste");
      await typeAddQuantity("40");
      await userEvent.click(
        screen.getByRole("button", { name: "Adicionar Cabo de teste" }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        status === 503
          ? "Não foi possível confirmar se o pedido foi salvo."
          : "Não foi possível salvar",
      );
      expect(screen.getByText("R$ 0,00")).toBeVisible();
      expect(screen.queryByText("R$ 756,00")).not.toBeInTheDocument();
      expect(writes).toBe(1);
    },
  );

  it("rejects an invalid line edit with a message before writing", async () => {
    let writes = 0;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json(order([item(2)])),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, () => {
        writes += 1;
        return HttpResponse.json(order());
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: `Quantidade de ${product.code}`,
    });
    await userEvent.clear(quantity);
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "0");
    await userEvent.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Informe uma quantidade inteira",
    );
    expect(writes).toBe(0);
  });

  it.each([
    [403, "Você não tem acesso a este pedido."],
    [404, "Pedido não encontrado."],
  ])("hides order details after a %i read", async (status, message) => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json({ private: "secret-order" }, { status }),
      ),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(
      screen.queryByRole("button", { name: "Tentar de novo" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("secret-order")).not.toBeInTheDocument();
    expect(screen.queryByText(customer.companyName)).not.toBeInTheDocument();
  });
  it.each([500, 200])("offers retry after a %i failed read", async (status) => {
    let reads = 0;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => {
        reads += 1;
        return reads === 1
          ? HttpResponse.json(status === 500 ? {} : { id }, { status })
          : HttpResponse.json(order());
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    await userEvent.click(
      await screen.findByRole("button", { name: "Tentar de novo" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    expect(reads).toBe(2);
  });

  it.each(["ADMIN"] as const)(
    "denies %s before requesting an order",
    async (role) => {
      let reads = 0;
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, () => {
          reads += 1;
          return HttpResponse.json(order());
        }),
      );
      renderPortal(role, `/pedidos/${id}`);
      expect(
        await screen.findByRole("heading", {
          name: "Você não tem acesso a esta página",
        }),
      ).toBeVisible();
      expect(reads).toBe(0);
    },
  );

  it("redirects a visitor before requesting an order", async () => {
    let reads = 0;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => {
        reads += 1;
        return HttpResponse.json(order());
      }),
    );
    renderPortal(null, `/pedidos/${id}`);
    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeVisible();
    expect(reads).toBe(0);
  });
});

describe("order flow after review", () => {
  async function addCable(quantity = "40") {
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    await screen.findByText("Cabo de teste");
    await typeAddQuantity(quantity);
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar Cabo de teste" }),
    );
  }

  it("explains a refused new draft and reads the customer record again", async () => {
    let reads = 0;
    server.use(
      http.get(`${origin}/api/v1/customers/C0007`, () => {
        reads += 1;
        return HttpResponse.json(
          reads === 1
            ? customer
            : {
                ...customer,
                status: "BLOQUEADO",
                newOrder: { allowed: false, reasons: ["CUSTOMER_BLOCKED"] },
              },
        );
      }),
      http.post(`${origin}/api/v1/orders`, () =>
        HttpResponse.json(
          {
            type: "https://node-boilerplate.dev/problems/customer-not-eligible",
            title: "Customer not eligible",
            status: 409,
            reasons: ["CUSTOMER_BLOCKED"],
          },
          { status: 409 },
        ),
      ),
    );
    renderPortal("SELLER", "/clientes/C0007");
    await userEvent.click(
      await screen.findByRole("button", { name: "+ Novo pedido" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Este cliente não pode receber um pedido agora. Confira o motivo na ficha.",
    );
    expect(screen.getByRole("alert")).not.toHaveTextContent("Tente novamente");
    await waitFor(() => expect(reads).toBe(2));
    expect(
      await screen.findByRole("button", { name: "+ Novo pedido" }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("names the cause and products when the server refuses a change", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(order())),
      http.get(`${origin}/api/v1/products`, () =>
        HttpResponse.json({ products: [product] }),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, () =>
        HttpResponse.json(
          {
            type: "https://node-boilerplate.dev/problems/product-not-available",
            title: "Product not available",
            status: 422,
            productCodes: ["P00012"],
          },
          { status: 422 },
        ),
      ),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    await addCable();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Produto indisponível para pedido: P00012.",
    );
  });

  it("reads the order again when it is no longer a draft", async () => {
    let reads = 0;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => {
        reads += 1;
        return HttpResponse.json(
          reads === 1 ? order() : { ...order(), status: "SENDING" },
        );
      }),
      http.get(`${origin}/api/v1/products`, () =>
        HttpResponse.json({ products: [product] }),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, () =>
        HttpResponse.json(
          {
            type: "https://node-boilerplate.dev/problems/order-not-draft",
            title: "Order not draft",
            status: 409,
          },
          { status: 409 },
        ),
      ),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    await addCable();
    expect(
      await screen.findByText("Este pedido não está mais em montagem."),
    ).toBeVisible();
    expect(
      await screen.findByRole("heading", { name: "Histórico" }),
    ).toBeVisible();
    await waitFor(() => expect(reads).toBe(2));
  });

  it.each([
    [403, "Você não tem acesso a este pedido."],
    [404, "Pedido não encontrado."],
  ] as const)(
    "hides a draft immediately after a %i replacement",
    async (status, message) => {
      let answer!: () => void;
      const held = new Promise<void>((resolve) => (answer = resolve));
      let reads = 0;
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, async () => {
          reads += 1;
          if (reads === 1) return HttpResponse.json(order([item(2, other)]));
          await held;
          return HttpResponse.json({}, { status });
        }),
        http.put(`${origin}/api/v1/orders/:id/items`, () =>
          HttpResponse.json({}, { status }),
        ),
      );

      try {
        renderPortal("SELLER", `/pedidos/${id}`);
        await screen.findByText(other.description);
        await userEvent.click(
          screen.getByRole("button", {
            name: `Remover item: ${other.description}`,
          }),
        );
        expect(await screen.findByRole("alert")).toHaveTextContent(message);
        await waitFor(() => expect(reads).toBe(2));
        expect(screen.queryByText(/Customer Seven/)).not.toBeInTheDocument();
        expect(screen.queryByText(other.description)).not.toBeInTheDocument();
        expect(
          screen.queryByRole("region", { name: "Resumo do pedido" }),
        ).not.toBeInTheDocument();
      } finally {
        answer();
      }
    },
  );

  it.each(["network", "server", "invalid response"] as const)(
    "blocks edits after an unconfirmed replacement due to %s",
    async (failure) => {
      let answer!: () => void;
      const held = new Promise<void>((resolve) => (answer = resolve));
      let reads = 0;
      const writes: unknown[] = [];
      const existingLine = item(1, other);
      const savedLine = item(2);
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, async () => {
          reads += 1;
          if (reads === 1) return HttpResponse.json(order([existingLine]));
          await held;
          return HttpResponse.json(order([existingLine, savedLine]));
        }),
        http.get(`${origin}/api/v1/products`, () =>
          HttpResponse.json({ products: [product] }),
        ),
        http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
          writes.push(await request.json());
          if (writes.length > 1)
            return HttpResponse.json(order([existingLine, item(4)]));
          if (failure === "network") return HttpResponse.error();
          if (failure === "server")
            return HttpResponse.json({}, { status: 503 });
          return HttpResponse.json({ id });
        }),
      );

      try {
        renderPortal("SELLER", `/pedidos/${id}`);
        await screen.findByText(other.description);
        await addCable("2");
        expect(await screen.findByRole("alert")).toHaveTextContent(
          "Não foi possível confirmar se o pedido foi salvo.",
        );
        expect(screen.getByText("Conferindo o rascunho salvo…")).toBeVisible();
        const add = screen.getByRole("button", {
          name: "Adicionar Cabo de teste",
        });
        expect(add).toHaveAttribute("aria-disabled", "true");
        expect(screen.getByText(other.description)).toBeVisible();
        await waitFor(() => expect(reads).toBe(2));
        await userEvent.click(add);
        expect(writes).toHaveLength(1);

        answer();
        expect(
          await screen.findByRole("spinbutton", {
            name: `Quantidade de ${product.code}`,
          }),
        ).toHaveValue(2);
        await waitFor(() => expect(add).not.toHaveAttribute("aria-disabled"));
        await userEvent.click(add);
        await waitFor(() =>
          expect(writes).toEqual([
            {
              items: [
                { productCode: other.code, quantity: 1 },
                { productCode: product.code, quantity: 2 },
              ],
            },
            {
              items: [
                { productCode: other.code, quantity: 1 },
                { productCode: product.code, quantity: 4 },
              ],
            },
          ]),
        );
      } finally {
        answer();
      }
    },
  );

  it("never shows a cached draft before a revisit read answers", async () => {
    let answer!: () => void;
    const held = new Promise<void>((resolve) => (answer = resolve));
    let reads = 0;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, async () => {
        reads += 1;
        if (reads === 1) return HttpResponse.json(order());
        await held;
        return HttpResponse.json({}, { status: 403 });
      }),
    );
    const { router } = renderPortal("SELLER", `/pedidos/${id}`);
    expect(await screen.findByText(/Customer Seven/)).toBeVisible();
    await router.navigate("/clientes");
    await waitFor(() =>
      expect(screen.queryByText(/Customer Seven/)).toBeNull(),
    );
    await router.navigate(`/pedidos/${id}`);
    await waitFor(() => expect(reads).toBe(2));
    expect(screen.queryByText(/Customer Seven/)).toBeNull();
    answer();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Você não tem acesso a este pedido.",
    );
    expect(screen.queryByText(/Customer Seven/)).toBeNull();
  });

  it("follows the server's over-limit figure", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json({
          ...order([item(40)], 100_000),
          credit: { availableCents: 100_000, exceedsCents: 5_000 },
        }),
      ),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    expect(await screen.findByText("Acima do limite disponível")).toBeVisible();
    expect(screen.getByText(/excede o limite em R\$ 50,00/)).toBeVisible();
  });

  it("keeps focus on the quantity field while it saves and moves it to the list after removal", async () => {
    let current = order([item(40)]);
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(current)),
      http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
        const body = (await request.json()) as {
          items: { productCode: string; quantity: number }[];
        };
        current = order(body.items.map((entry) => item(entry.quantity)));
        return HttpResponse.json(current);
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "41{Enter}");
    expect(await screen.findAllByText("R$ 774,90")).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: /^Atualizar/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("spinbutton", { name: "Quantidade de P00012" }),
    ).toHaveFocus();
    expect(
      screen.getByRole("spinbutton", { name: "Quantidade de P00012" }),
    ).toHaveValue(41);
    await userEvent.click(
      screen.getByRole("button", { name: "Remover item: Cabo de teste" }),
    );
    expect(await screen.findByText("Nenhum item no pedido.")).toBeVisible();
    expect(document.activeElement).toHaveTextContent("Nenhum item no pedido.");
  });
});

describe("order flow after the manager review", () => {
  it.each(["abc", "products"])(
    "shows a missing order without retry or request for the id %s",
    async (invalidId) => {
      const reads: string[] = [];
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, ({ request }) => {
          reads.push(request.url);
          return HttpResponse.json({}, { status: 400 });
        }),
      );
      renderPortal("SELLER", `/pedidos/${invalidId}`);
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Pedido não encontrado.",
      );
      expect(screen.getByRole("heading", { name: "Pedido" })).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Tentar de novo" }),
      ).not.toBeInTheDocument();
      expect(reads).toEqual([]);
    },
  );

  it("shows a missing order without retry after a 400 read", async () => {
    let reads = 0;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => {
        reads += 1;
        return HttpResponse.json({}, { status: 400 });
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Pedido não encontrado.",
    );
    expect(
      screen.queryByRole("button", { name: "Tentar de novo" }),
    ).not.toBeInTheDocument();
    expect(reads).toBe(1);
  });

  it("keeps the confirmed draft after a 400 replacement", async () => {
    let reads = 0;
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => {
        reads += 1;
        return HttpResponse.json(order([item(40)]));
      }),
      http.put(`${origin}/api/v1/orders/:id/items`, () =>
        HttpResponse.json({}, { status: 400 }),
      ),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "41");
    await userEvent.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível salvar o pedido.",
    );
    expect(
      screen.getByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    expect(screen.getByText(/Customer Seven/)).toBeVisible();
    expect(screen.getAllByText("R$ 756,00")).toHaveLength(2);
    expect(reads).toBe(1);
  });

  it("returns a refused quantity to the confirmed one and keeps an invalid entry", async () => {
    const writes: unknown[] = [];
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json(order([item(40)])),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json(
          {
            type: "https://node-boilerplate.dev/problems/product-not-available",
            title: "Product not available",
            status: 422,
            productCodes: ["P00012"],
          },
          { status: 422 },
        );
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "60");
    await userEvent.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Produto indisponível para pedido: P00012.",
    );
    expect(writes).toEqual([
      { items: [{ productCode: "P00012", quantity: 60 }] },
    ]);
    await waitFor(() => expect(quantity).toHaveValue(40));
    expect(screen.getByText("Subtotal:")).toHaveTextContent("R$ 756,00");

    await userEvent.clear(quantity);
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "0");
    await userEvent.tab();
    expect(quantity).toHaveAccessibleDescription(
      "Informe uma quantidade inteira de 1 a 9.999.",
    );
    expect(quantity).toHaveValue(0);
    expect(writes).toHaveLength(1);
  });

  it("titles an order that is no longer a draft as Pedido", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json({ ...order([item(2)]), status: "SENT" }),
      ),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    expect(
      await screen.findByRole("heading", { name: "Histórico" }),
    ).toBeVisible();
    expect(
      screen.queryByText("Este pedido não está mais em montagem."),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pedido" })).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Pedido em montagem" }),
    ).not.toBeInTheDocument();
  });
});

describe("draft not sent notice while the server does not send orders", () => {
  const notice =
    "Este rascunho fica salvo, mas ainda não é enviado à DistriLux: o envio pelo portal entra na próxima versão. Envie o pedido pelo canal de sempre.";

  it("tells a seller next to New order that drafts are not sent yet", async () => {
    server.use(
      http.get(`${origin}/api/v1/customers/C0007`, () =>
        HttpResponse.json(customer),
      ),
    );
    renderPortal("SELLER", "/clientes/C0007");
    await screen.findByRole("button", { name: "+ Novo pedido" });
    expect(screen.getByText(notice)).toBeVisible();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it.each(["MANAGER", "FINANCE"] as const)(
    "does not show the notice on a customer record to %s",
    async (role) => {
      server.use(
        http.get(`${origin}/api/v1/customers/C0007`, () =>
          HttpResponse.json(customer),
        ),
      );
      renderPortal(role, "/clientes/C0007");
      await screen.findByRole("button", { name: "+ Novo pedido" });
      expect(screen.queryByText(notice)).not.toBeInTheDocument();
    },
  );

  it("does not show the notice on a sample customer record", async () => {
    modes.orders = "example";
    modes.customers = "example";
    renderPortal("SELLER", "/clientes/EX-C-9005");
    await screen.findByRole("button", { name: "+ Novo pedido" });
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  // A back-end older than the sending flag does not send it: sending is off.
  it.each([
    ["says sending is off", { submissionEnabled: false }],
    ["does not say whether it sends", {}],
  ])(
    "shows the notice and no send in a server draft when the server %s",
    async (_name, flag) => {
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, () =>
          HttpResponse.json({ ...order([item(2)]), ...flag }),
        ),
      );
      renderPortal("SELLER", `/pedidos/${id}`);
      await screen.findByRole("heading", { name: "Pedido em montagem" });
      expect(screen.getByText(notice)).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Enviar ao ERP" }),
      ).not.toBeInTheDocument();
    },
  );

  it.each([
    ["says sending is off", { submissionEnabled: false }],
    ["does not say whether it sends", {}],
  ])(
    "offers no retry on an order that failed to send when the server %s",
    async (_name, flag) => {
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, () =>
          HttpResponse.json({
            ...order([item(2)]),
            status: "SEND_ERROR",
            ...flag,
          }),
        ),
      );
      renderPortal("SELLER", `/pedidos/${id}`);
      await screen.findByRole("heading", { name: "Histórico" });
      expect(
        screen.queryByRole("button", { name: "Tentar de novo" }),
      ).not.toBeInTheDocument();
    },
  );

  it("does not show the notice in an order outside DRAFT", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json({ ...order([item(2)]), status: "SENT" }),
      ),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Histórico" });
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it("does not show the notice in a sample draft", async () => {
    modes.orders = "example";
    modes.customers = "example";
    renderPortal("SELLER", "/clientes/EX-C-9005");
    await userEvent.click(
      await screen.findByRole("button", { name: "+ Novo pedido" }),
    );
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Enviar ao ERP" }),
    ).toBeInTheDocument();
  });

  describe("once the server sends orders", () => {
    // The customer record does not say whether the server sends orders, so it
    // keeps the notice; the draft, which says it, decides.
    it("still tells a seller on a customer record", async () => {
      server.use(
        http.get(`${origin}/api/v1/customers/C0007`, () =>
          HttpResponse.json(customer),
        ),
      );
      renderPortal("SELLER", "/clientes/C0007");
      await screen.findByRole("button", { name: "+ Novo pedido" });
      expect(screen.getByText(notice)).toBeVisible();
    });

    it("offers sending in a server draft without the notice", async () => {
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, () =>
          HttpResponse.json({ ...order([item(2)]), submissionEnabled: true }),
        ),
      );
      renderPortal("SELLER", `/pedidos/${id}`);
      await screen.findByRole("heading", { name: "Pedido em montagem" });
      expect(
        await screen.findByRole("button", { name: "Enviar ao ERP" }),
      ).toBeVisible();
      expect(screen.queryByText(notice)).not.toBeInTheDocument();
    });

    it("offers a retry on an order that failed to send", async () => {
      server.use(
        http.get(`${origin}/api/v1/orders/:id`, () =>
          HttpResponse.json({
            ...order([item(2)]),
            status: "SEND_ERROR",
            submissionEnabled: true,
          }),
        ),
      );
      renderPortal("SELLER", `/pedidos/${id}`);
      expect(
        await screen.findByRole("button", { name: "Tentar de novo" }),
      ).toBeVisible();
    });
  });
});

describe("order editor after the manual test", () => {
  function serveDraft(initial: Item[] = [], holdWrites = false) {
    let current = order(initial);
    const writes: { items: { productCode: string; quantity: number }[] }[] = [];
    const releases: (() => void)[] = [];
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(current)),
      http.get(`${origin}/api/v1/products`, () =>
        HttpResponse.json({ products: [product, other] }),
      ),
      http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
        const body = (await request.json()) as (typeof writes)[number];
        writes.push(body);
        if (holdWrites) await new Promise<void>((go) => releases.push(go));
        current = order(
          body.items.map((entry) =>
            item(
              entry.quantity,
              entry.productCode === other.code ? other : product,
            ),
          ),
        );
        return HttpResponse.json(current);
      }),
    );
    return { writes, releases };
  }

  it("shows the short-search hint right under the product search after a pause", async () => {
    serveDraft();
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    const search = screen.getByRole("searchbox", { name: "Buscar produto" });
    const hint = "Digite ao menos 2 caracteres para buscar.";

    expect(screen.queryByText(hint)).not.toBeInTheDocument();
    await userEvent.type(search, "c");
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
    const shown = await screen.findByText(hint);
    expect(search).toHaveAccessibleDescription(hint);
    const quantity = screen.getByRole("spinbutton", {
      name: "Quantidade para adicionar",
    });
    expect(
      search.compareDocumentPosition(shown) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      shown.compareDocumentPosition(quantity) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await userEvent.type(search, "a");
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
  });

  it("shows the table price as the result's main figure", async () => {
    serveDraft();
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    const price = await screen.findByText("R$ 18,90");
    expect(price).toHaveClass("text-xl", "font-bold", "text-ink");
    expect(screen.getByText("P00012 · M")).toHaveClass("text-sm");
  });

  it("confirms an added product on its button and announces it", async () => {
    serveDraft();
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    const add = await screen.findByRole("button", {
      name: "Adicionar Cabo de teste",
    });
    expect(add).toHaveTextContent(/^Adicionar$/);
    // Faded until hovered: not the primary blue of a main action.
    expect(add).toHaveClass("text-ink-muted", "hover:text-azul");
    // The quantity starts at one unit.
    expect(
      screen.getByRole("spinbutton", { name: "Quantidade para adicionar" }),
    ).toHaveValue(1);
    await typeAddQuantity("3");
    await userEvent.click(add);

    const added = await screen.findByRole("button", {
      name: "Adicionado: Cabo de teste. Adicionar mais",
    });
    expect(added).toHaveTextContent(/^Adicionado ✓$/);
    expect(added.querySelector("[aria-hidden='true']")).toHaveTextContent("✓");
    expect(added).toHaveClass("bg-azul", "text-on-azul");
    expect(
      screen.getByRole("button", { name: "Adicionar Disjuntor de teste" }),
    ).toHaveTextContent(/^Adicionar$/);
    expect(
      screen
        .getAllByRole("status")
        .some(
          (region) =>
            region.textContent === "Cabo de teste adicionado ao pedido.",
        ),
    ).toBe(true);
  });

  it("announces each add, even the same product twice in a row", async () => {
    const { writes } = serveDraft();
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    const message = "Cabo de teste adicionado ao pedido.";
    const announcement = () =>
      screen
        .getAllByRole("status")
        .find((region) => region.textContent?.trim() === message);
    await typeAddQuantity("2");

    await userEvent.click(
      await screen.findByRole("button", { name: "Adicionar Cabo de teste" }),
    );
    await waitFor(() => expect(announcement()).toBeDefined());
    const region = announcement();
    const first = region?.textContent;

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Adicionado: Cabo de teste. Adicionar mais",
      }),
    );
    await waitFor(() => expect(writes).toHaveLength(2));
    await waitFor(() => expect(region?.textContent).not.toBe(first));
    expect(region?.textContent?.trim()).toBe(message);
    expect(announcement()).toBe(region);
  });

  it("keeps the add and remove buttons' look during a save and ignores their clicks", async () => {
    const { writes, releases } = serveDraft([item(40)], true);
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      "cabo",
    );
    const added = await screen.findByRole("button", {
      name: "Adicionado: Cabo de teste. Adicionar mais",
    });
    const remove = screen.getByRole("button", {
      name: "Remover item: Cabo de teste",
    });

    await userEvent.clear(quantity);
    await userEvent.type(quantity, "5{Enter}");
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(screen.getByText("Salvando pedido…")).toBeVisible();
    for (const button of [added, remove]) {
      expect(button).toHaveAttribute("aria-busy", "true");
      expect(button).not.toHaveAttribute("aria-disabled");
      expect(button).not.toHaveClass("bg-surface-alt", "text-ink-muted");
    }
    expect(added).toHaveClass("bg-azul", "text-on-azul");
    expect(remove).toHaveClass("border-line-forte", "text-ink");
    await userEvent.click(added);
    await userEvent.click(remove);
    expect(writes).toHaveLength(1);

    releases.shift()?.();
    await waitFor(() => expect(remove).not.toHaveAttribute("aria-busy"));
    expect(writes).toHaveLength(1);
    await userEvent.click(remove);
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1]).toEqual({ items: [] });
    releases.shift()?.();
    expect(await screen.findByText("Nenhum item no pedido.")).toBeVisible();
  });

  it("saves a typed quantity on its own after a pause, without an update button", async () => {
    const { writes } = serveDraft([item(40)]);
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    expect(
      screen.queryByRole("button", { name: /^Atualizar/ }),
    ).not.toBeInTheDocument();

    await userEvent.clear(quantity);
    await userEvent.type(quantity, "12");
    expect(writes).toHaveLength(0);
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toEqual({
      items: [{ productCode: "P00012", quantity: 12 }],
    });
    expect(await screen.findAllByText("R$ 226,80")).toHaveLength(2);
    expect(quantity).toHaveFocus();
    expect(quantity).toHaveValue(12);
  });

  it("does not save the same quantity twice when the field loses focus after the pause", async () => {
    const { writes } = serveDraft([item(40)]);
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "12");
    await waitFor(() => expect(writes).toHaveLength(1));
    await screen.findAllByText("R$ 226,80");
    await userEvent.tab();
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(writes).toHaveLength(1);
  });

  it("announces the save and sends the latest quantity typed while a save is pending", async () => {
    const { writes, releases } = serveDraft([item(40)], true);
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });

    await userEvent.clear(quantity);
    await userEvent.type(quantity, "5{Enter}");
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(screen.getByText("Salvando pedido…")).toHaveAttribute(
      "role",
      "status",
    );
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "7{Enter}");
    expect(writes).toHaveLength(1);

    releases.shift()?.();
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(quantity).toHaveValue(7);
    expect(writes[1]).toEqual({
      items: [{ productCode: "P00012", quantity: 7 }],
    });
    releases.shift()?.();
    expect(await screen.findAllByText("R$ 132,30")).toHaveLength(2);
    expect(quantity).toHaveValue(7);
  });

  it("keeps an invalid quantity for correction and saves nothing after the pause", async () => {
    const { writes } = serveDraft([item(40)]);
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(quantity);
    expect(
      await screen.findByText("Informe uma quantidade inteira de 1 a 9.999."),
    ).toBeVisible();
    expect(quantity).toHaveValue(null);
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "0");
    await userEvent.tab();
    expect(
      screen.getByText("Informe uma quantidade inteira de 1 a 9.999."),
    ).toBeVisible();
    expect(quantity).toHaveValue(0);
    expect(writes).toHaveLength(0);
  });

  async function addCableFromSearch(quantity: string) {
    const search = screen.getByRole("searchbox", { name: "Buscar produto" });
    if (search instanceof HTMLInputElement && search.value === "")
      await userEvent.type(search, "cabo");
    const addQuantity = screen.getByRole("spinbutton", {
      name: "Quantidade para adicionar",
    });
    await userEvent.clear(addQuantity);
    await userEvent.type(addQuantity, quantity);
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Adicionado: Cabo de teste. Adicionar mais",
      }),
    );
  }

  it("follows a later add after Enter in an unchanged quantity field", async () => {
    const { writes } = serveDraft([item(3)]);
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.type(quantity, "{Enter}");
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(writes).toHaveLength(0);

    await addCableFromSearch("5");
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toEqual({
      items: [{ productCode: "P00012", quantity: 8 }],
    });
    expect(await screen.findAllByText("R$ 151,20")).toHaveLength(2);
    expect(quantity).toHaveValue(8);
  });

  it("follows a later add after a quantity typed during another save returns to the saved one", async () => {
    const { writes, releases } = serveDraft([item(3), item(2, other)], true);
    renderPortal("SELLER", `/pedidos/${id}`);
    const cable = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    const breaker = screen.getByRole("spinbutton", {
      name: "Quantidade de P00031",
    });
    await userEvent.clear(breaker);
    await userEvent.type(breaker, "4{Enter}");
    await waitFor(() => expect(writes).toHaveLength(1));

    await userEvent.clear(cable);
    await userEvent.type(cable, "4{Enter}");
    await userEvent.clear(cable);
    await userEvent.type(cable, "3{Enter}");
    releases.shift()?.();
    await screen.findAllByText("R$ 200,00");
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(writes).toHaveLength(1);

    await addCableFromSearch("5");
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1]).toEqual({
      items: [
        { productCode: "P00012", quantity: 8 },
        { productCode: "P00031", quantity: 4 },
      ],
    });
    releases.shift()?.();
    expect(await screen.findAllByText("R$ 151,20")).toHaveLength(1);
    expect(cable).toHaveValue(8);
  });

  it("keeps a typed quantity when the previous one is confirmed and then saves it", async () => {
    const { writes, releases } = serveDraft([item(3)], true);
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "5{Enter}");
    await waitFor(() => expect(writes).toHaveLength(1));
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "3{Enter}");

    releases.shift()?.();
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(quantity).toHaveValue(3);
    expect(writes[1]).toEqual({
      items: [{ productCode: "P00012", quantity: 3 }],
    });
    releases.shift()?.();
    expect(await screen.findAllByText("R$ 56,70")).toHaveLength(2);
    expect(quantity).toHaveValue(3);
  });

  it("follows the draft after paused edits during another save end where they started", async () => {
    const { writes, releases } = serveDraft([item(3), item(2, other)], true);
    renderPortal("SELLER", `/pedidos/${id}`);
    const cable = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    const breaker = screen.getByRole("spinbutton", {
      name: "Quantidade de P00031",
    });
    await userEvent.clear(breaker);
    await userEvent.type(breaker, "4{Enter}");
    await waitFor(() => expect(writes).toHaveLength(1));

    await userEvent.clear(cable);
    await userEvent.type(cable, "4");
    await new Promise((resolve) => setTimeout(resolve, 700));
    await userEvent.clear(cable);
    await userEvent.type(cable, "3");
    await new Promise((resolve) => setTimeout(resolve, 700));
    releases.shift()?.();
    await screen.findAllByText("R$ 200,00");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(writes).toHaveLength(1);

    await addCableFromSearch("5");
    await waitFor(() => expect(writes).toHaveLength(2));
    releases.shift()?.();
    await screen.findAllByText("R$ 151,20");
    expect(cable).toHaveValue(8);

    await userEvent.clear(cable);
    await userEvent.type(cable, "9{Enter}");
    await waitFor(() => expect(writes).toHaveLength(3));
    expect(writes[2]).toEqual({
      items: [
        { productCode: "P00012", quantity: 9 },
        { productCode: "P00031", quantity: 4 },
      ],
    });
    releases.shift()?.();
    expect(await screen.findAllByText("R$ 170,10")).toHaveLength(1);
    expect(cable).toHaveValue(9);
  });

  it("S3-41-A3 does not replay item replacement after reconnecting", async () => {
    let writes = 0;
    serveDraft([item(2)]);
    server.use(
      http.put(`${origin}/api/v1/orders/:id/items`, () => {
        writes += 1;
        return writes === 1
          ? HttpResponse.error()
          : HttpResponse.json(order([]));
      }),
    );
    renderPortal("SELLER", `/pedidos/${id}`);
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    onlineManager.setOnline(false);
    await userEvent.click(
      screen.getByRole("button", { name: "Remover item: Cabo de teste" }),
    );
    await waitFor(() => expect(writes).toBe(1));
    onlineManager.setOnline(true);
    await expect(
      screen.findByText("Não foi possível confirmar se o pedido foi salvo."),
    ).resolves.toBeVisible();
    expect(writes).toBe(1);
    expect(
      screen.getByRole("button", { name: "Remover item: Cabo de teste" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("spinbutton", { name: "Quantidade de P00012" }),
    ).toHaveValue(2);
    await userEvent.click(
      screen.getByRole("button", { name: "Remover item: Cabo de teste" }),
    );
    await waitFor(() => expect(writes).toBe(2));
    expect(await screen.findByText("Nenhum item no pedido.")).toBeVisible();
  });

  it("S3-41-A3 discards an offline quantity confirmed during another save", async () => {
    const { writes, releases } = serveDraft([item(3)], true);
    renderPortal("SELLER", `/pedidos/${id}`);
    const quantity = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    const user = userEvent.setup();

    try {
      await user.clear(quantity);
      await user.type(quantity, "5{Enter}");
      await waitFor(() => expect(writes).toHaveLength(1));
      expect(writes[0]).toEqual({
        items: [{ productCode: product.code, quantity: 5 }],
      });

      onlineManager.setOnline(false);
      await user.clear(quantity);
      await user.type(quantity, "7{Enter}");
      expect(writes).toHaveLength(1);

      onlineManager.setOnline(true);
      releases.shift()?.();
      await screen.findAllByText("R$ 94,50");

      await user.clear(quantity);
      await user.type(quantity, "8{Enter}");
      await waitFor(() =>
        expect(writes[1]).toEqual({
          items: [{ productCode: product.code, quantity: 8 }],
        }),
      );
      releases.shift()?.();
      await screen.findAllByText("R$ 151,20");
      expect(writes).toHaveLength(2);
    } finally {
      for (const release of releases) release();
    }
  });

  it("keeps an invalid quantity's message on its line while another line saves", async () => {
    const { writes } = serveDraft([item(40), item(2, other)]);
    renderPortal("SELLER", `/pedidos/${id}`);
    const cable = await screen.findByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    const breaker = screen.getByRole("spinbutton", {
      name: "Quantidade de P00031",
    });
    const message = "Informe uma quantidade inteira de 1 a 9.999.";
    await userEvent.clear(cable);
    await userEvent.type(cable, "0");
    await userEvent.tab();
    expect(cable).toHaveAccessibleDescription(message);
    expect(cable).toHaveAttribute("aria-invalid", "true");

    await userEvent.clear(breaker);
    await userEvent.type(breaker, "4{Enter}");
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(await screen.findAllByText("R$ 200,00")).toHaveLength(1);
    expect(cable).toHaveValue(0);
    expect(cable).toHaveAccessibleDescription(message);
    expect(cable).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(message)).toBeVisible();
    expect(breaker).not.toHaveAttribute("aria-invalid");

    await userEvent.clear(cable);
    await userEvent.type(cable, "41");
    expect(cable).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });
});

describe("S3-41 offline draft creation", () => {
  it("S3-41-A1 shows the generic create error offline and requires an explicit online retry", async () => {
    let posts = 0;
    server.use(
      http.get(`${origin}/api/v1/customers/C0007`, () =>
        HttpResponse.json(customer),
      ),
      http.post(`${origin}/api/v1/orders`, () => {
        posts += 1;
        return HttpResponse.json(order(), { status: 201 });
      }),
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(order())),
    );
    renderPortal("SELLER", "/clientes/C0007");
    const create = await screen.findByRole("button", { name: "+ Novo pedido" });
    onlineManager.setOnline(false);
    await userEvent.click(create);
    await screen.findByText(
      "Não foi possível criar o pedido. Tente novamente.",
    );
    expect(posts).toBe(0);
    onlineManager.setOnline(true);
    // Proves nothing is sent again after the connection returns.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(posts).toBe(0);
    await userEvent.click(
      screen.getByRole("button", { name: "+ Novo pedido" }),
    );
    await screen.findByRole("heading", { name: "Pedido em montagem" });
    expect(posts).toBe(1);
  });

  it("does not replay clicks after leaving and returning to the customer", async () => {
    let posts = 0;
    server.use(
      http.get(`${origin}/api/v1/customers/C0007`, () =>
        HttpResponse.json(customer),
      ),
      http.post(`${origin}/api/v1/orders`, () => {
        posts += 1;
        return HttpResponse.error();
      }),
    );
    const { router } = renderPortal("SELLER", "/clientes/C0007");
    await screen.findByRole("button", { name: "+ Novo pedido" });
    onlineManager.setOnline(false);
    await userEvent.click(
      screen.getByRole("button", { name: "+ Novo pedido" }),
    );
    await screen.findByText(
      "Não foi possível criar o pedido. Tente novamente.",
    );
    await router.navigate("/inicio");
    await router.navigate("/clientes/C0007");
    await userEvent.click(
      await screen.findByRole("button", { name: "+ Novo pedido" }),
    );
    await screen.findByText(
      "Não foi possível criar o pedido. Tente novamente.",
    );
    onlineManager.setOnline(true);
    // Proves nothing is sent again after the connection returns.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(posts).toBe(0);
  });
});
