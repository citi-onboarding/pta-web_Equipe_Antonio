import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import {
  CUSTOMER_SEARCH_GROUP_SIZE as group,
  CUSTOMER_SEARCH_PAGE_SIZE as pageSize,
} from "@/features/orders/lib/customers-orders";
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
const endpoint = `${origin}/api/v1/orders`;
const first = {
  id: "0f104afd-213b-4d73-a857-d24f8c047f7a",
  customer: { code: "C0007", companyName: "Oficina Cambará" },
  seller: "Marina Teixeira",
  createdAt: "2026-12-02T17:10:00.000Z",
  totalCents: 75600,
  status: "SENT",
  erpOrderNumber: 70001,
};
const second = {
  ...first,
  id: "0f104afd-213b-4d73-a857-d24f8c047f7b",
  customer: { code: "C0008", companyName: "Elétrica Suape" },
  seller: "Juliana Freitas",
  createdAt: "2026-12-01T17:10:00.000Z",
  status: "AWAITING_FINANCE",
  erpOrderNumber: null,
};
const credit = { availableCents: 70000, exceedsCents: 5600 };
const detail = {
  id: second.id,
  customer: second.customer,
  status: second.status,
  items: [
    {
      productCode: "P00012",
      description: "Cabo de teste",
      unit: "M",
      quantity: 40,
      unitPriceCents: 1890,
      subtotalCents: 75600,
      needsReview: true,
    },
  ],
  totalCents: 75600,
  credit,
  history: [
    {
      fromStatus: null,
      toStatus: "DRAFT",
      changedBy: { name: null, role: "SELLER" },
      changedAt: "2026-12-01T16:00:00.000Z",
      note: null,
    },
    {
      fromStatus: "CREDIT_BLOCKED",
      toStatus: "AWAITING_FINANCE",
      changedBy: { name: "Patrícia", role: "SELLER" },
      changedAt: "2026-12-01T17:10:00.000Z",
      note: "Análise <prioritária>",
    },
  ],
};

function mockList(
  respond: (params: Record<string, string>) => Response = (params) =>
    HttpResponse.json({
      orders: [first, second].filter(
        (order) => !params.customer || order.customer.code === params.customer,
      ),
      page: Number(params.page),
      totalPages: 1,
    }),
) {
  const requests: Record<string, string>[] = [];
  server.use(
    http.get(endpoint, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      requests.push(params);
      return respond(params);
    }),
  );
  return requests;
}

function customerFound(customer: { code: string; companyName: string }) {
  return {
    ...customer,
    cnpj: "12345678000190",
    city: "Recife",
    state: "PE",
    seller: second.seller,
    hasOverdue: false,
    status: "ATIVO",
  };
}

function mockCustomerSearch(customers = [second.customer]) {
  const searches: string[] = [];
  server.use(
    http.get(`${origin}/api/v1/customers`, ({ request }) => {
      searches.push(new URL(request.url).searchParams.get("search") ?? "");
      return HttpResponse.json({ customers: customers.map(customerFound) });
    }),
  );
  return searches;
}

function renderPortal(
  role: "SELLER" | "MANAGER" | "FINANCE" | "ADMIN" | null,
  path: string,
  prepareCache?: (cache: ReturnType<typeof createQueryClient>) => void,
) {
  const cache = createQueryClient();
  const defaults = cache.getDefaultOptions();
  cache.setDefaultOptions({
    ...defaults,
    queries: { ...defaults.queries, retryDelay: 0 },
  });
  prepareCache?.(cache);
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
  sessionStorage.clear();
  modes.orders = "api";
  modes.customers = "api";
});

/** The customer's name in a row of the orders a name search found. */
async function findFoundCustomer(companyName: string) {
  await screen.findByText(/de clientes com “/, {}, { timeout: 4000 });
  return within(screen.getByRole("table")).findAllByRole("button", {
    name: `Filtrar pedidos de ${companyName}`,
  });
}

describe("orders routes", () => {
  it("shows a seller the rows in server order with formatted values and no seller filter", async () => {
    const requests = mockList();
    renderPortal("SELLER", "/pedidos?seller=Nilo&status=XYZ&page=0");

    expect(screen.getByRole("heading", { name: "Meus pedidos" })).toBeVisible();
    const table = await screen.findByRole("table");
    const [, firstRow, secondRow] = within(table).getAllByRole("row");
    expect(
      within(firstRow).getByText(first.customer.companyName),
    ).toBeVisible();
    expect(within(firstRow).getByText("02/12/2026 às 14h10")).toBeVisible();
    expect(within(firstRow).getByText(/R\$\s*756,00/)).toBeVisible();
    expect(within(firstRow).getByText("70001")).toBeVisible();
    expect(
      within(firstRow).getByText("Enviado ao ERP").parentElement,
    ).toHaveClass("bg-ok-bg");
    expect(
      within(secondRow).getByText(second.customer.companyName),
    ).toBeVisible();
    expect(within(secondRow).getByText("Aguardando financeiro")).toBeVisible();
    expect(
      within(secondRow).getByText("Sem número do ERP"),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Vendedor")).not.toBeInTheDocument();
    expect(document.querySelector("datalist")).toBeNull();
    expect(requests).toEqual([{ page: "1" }]);
  });

  it("applies a status when chosen, keeps it focused and lets Tab reach the results", async () => {
    const requests = mockList();
    const { router } = renderPortal("SELLER", "/pedidos");
    const user = userEvent.setup();

    await screen.findByRole("table");
    expect(
      screen.queryByRole("button", { name: "Aplicar filtros" }),
    ).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Status"), "SENT");
    await waitFor(() =>
      expect(requests.at(-1)).toEqual({ status: "SENT", page: "1" }),
    );
    expect(router.state.location.search).toBe("?status=SENT");
    const table = await screen.findByRole("table");
    expect(screen.getByLabelText("Status")).toHaveFocus();
    await user.tab();
    expect(
      screen.getByRole("button", { name: "Limpar filtros" }),
    ).toHaveFocus();
    await user.tab();
    expect(
      within(table).getByRole("button", {
        name: `Filtrar pedidos de ${first.customer.companyName}`,
      }),
    ).toHaveFocus();
  });
  it("paginates at the edges and returns from detail to the same URL", async () => {
    const requests = mockList((params) =>
      HttpResponse.json({
        orders: [second],
        page: Number(params.page),
        totalPages: 3,
      }),
    );
    server.use(http.get(`${endpoint}/:id`, () => HttpResponse.json(detail)));
    const { router } = renderPortal("SELLER", "/pedidos");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("button", { name: "Anterior" }),
    ).toHaveAttribute("aria-disabled", "true");
    const next = screen.getByRole("button", { name: "Próxima" });
    await user.click(next);
    expect(await screen.findByText("Página 2 de 3")).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Resultados de pedidos" }),
    ).toHaveFocus();
    expect(router.state.location.search).toBe("?page=2");
    expect(
      screen.getByRole("button", { name: "Anterior" }),
    ).not.toHaveAttribute("aria-disabled", "true");
    expect(requests.at(-1)).toEqual({ page: "2" });
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Página 3 de 3")).toBeVisible();
    expect(screen.getByRole("button", { name: "Próxima" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await user.click(
      screen.getByRole("link", {
        name: "Ver pedido de Elétrica Suape de 01/12/2026 às 14h10",
      }),
    );
    await user.click(
      await screen.findByRole("link", { name: "Voltar para Meus pedidos" }),
    );
    expect(await screen.findByText("Página 3 de 3")).toBeVisible();
    expect(router.state.location.search).toBe("?page=3");
    expect(localStorage.length).toBe(0);
  });

  it.each(["MANAGER", "FINANCE"] as const)(
    "sends exact team filters, preserves seller suggestions and clears filters for %s",
    async (role) => {
      const requests = mockList((params) =>
        HttpResponse.json({
          orders: params.seller
            ? [second]
            : [first, second, { ...first, id: detail.id.replace(/b$/, "c") }],
          page: Number(params.page),
          totalPages: 1,
        }),
      );
      const { router } = renderPortal(role, "/pedidos");
      const user = userEvent.setup();
      expect(screen.getByRole("heading", { name: "Pedidos" })).toBeVisible();
      await screen.findByRole("table");
      const seller = screen.getByLabelText("Vendedor");
      const suggestions = () =>
        Array.from(
          document
            .getElementById(
              screen.getByLabelText("Vendedor").getAttribute("list") ?? "",
            )
            ?.querySelectorAll("option") ?? [],
          (option) => option.value,
        ).sort();
      expect(suggestions()).toEqual(["Juliana Freitas", "Marina Teixeira"]);
      await user.type(seller, "Juliana Freitas");
      // No request carries a seller that is still being typed.
      expect(requests.some((params) => params.seller !== undefined)).toBe(
        false,
      );
      await user.selectOptions(screen.getByLabelText("Status"), "SEND_ERROR");
      await waitFor(() =>
        expect(requests.at(-1)).toEqual({
          seller: "Juliana Freitas",
          status: "SEND_ERROR",
          page: "1",
        }),
      );
      expect(requests.filter((params) => params.seller !== undefined)).toEqual([
        { seller: "Juliana Freitas", status: "SEND_ERROR", page: "1" },
      ]);
      await user.click(
        await screen.findByRole("button", {
          name: `Filtrar pedidos de ${second.customer.companyName}`,
        }),
      );
      await waitFor(() =>
        expect(requests.at(-1)).toEqual({
          seller: "Juliana Freitas",
          status: "SEND_ERROR",
          customer: "C0008",
          page: "1",
        }),
      );
      expect(suggestions()).toEqual(["Juliana Freitas", "Marina Teixeira"]);
      await user.clear(screen.getByLabelText("Vendedor"));
      await user.type(screen.getByLabelText("Vendedor"), "Nilo Serafim");
      await waitFor(() => expect(requests.at(-1)?.seller).toBe("Nilo Serafim"));
      await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
      await waitFor(() => expect(requests.at(-1)).toEqual({ page: "1" }));
      expect(router.state.location.search).toBe("");
    },
  );

  it.each(["search", "row"] as const)(
    "filters a seller's orders by customer from %s and combines the status",
    async (method) => {
      const requests = mockList((params) =>
        HttpResponse.json({
          orders: params.customer ? [second] : [first, second],
          page: Number(params.page),
          totalPages: 1,
        }),
      );
      const searches = mockCustomerSearch();
      modes.customers = "example";
      renderPortal("SELLER", "/pedidos");
      const user = userEvent.setup();
      await screen.findByRole("table");
      if (method === "search") {
        await user.type(screen.getByLabelText("Buscar cliente"), "Suape");
        await waitFor(() => expect(searches).toEqual(["Suape"]));
        const [row] = await findFoundCustomer(second.customer.companyName);
        await user.click(row!);
        expect(screen.getByLabelText("Buscar cliente")).toHaveValue("");
      } else {
        await user.click(
          within(screen.getByRole("table")).getByRole("button", {
            name: `Filtrar pedidos de ${second.customer.companyName}`,
          }),
        );
      }
      await waitFor(() =>
        expect(requests.at(-1)).toEqual({ customer: "C0008", page: "1" }),
      );
      await user.selectOptions(
        screen.getByLabelText("Status"),
        "AWAITING_FINANCE",
      );
      await waitFor(() =>
        expect(requests.at(-1)).toEqual({
          customer: "C0008",
          status: "AWAITING_FINANCE",
          page: "1",
        }),
      );
      const table = await screen.findByRole("table");
      expect(
        within(table).getByText(second.customer.companyName),
      ).toBeVisible();
      expect(
        within(table).queryByText(first.customer.companyName),
      ).not.toBeInTheDocument();
    },
  );

  it("distinguishes an empty filtered list from an out-of-range page", async () => {
    const requests = mockList((params) =>
      HttpResponse.json({
        orders: [],
        page: Number(params.page),
        totalPages: Number(params.page) === 9 ? 2 : 0,
      }),
    );
    renderPortal("SELLER", "/pedidos?status=SENT&page=9");
    const user = userEvent.setup();
    expect(
      await screen.findByText("Nenhum pedido nesta página."),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Ir para a primeira página" }),
    );
    expect(
      await screen.findByText("Nenhum pedido com esses filtros."),
    ).toBeVisible();
    expect(screen.queryByText("Nenhum pedido ainda")).not.toBeInTheDocument();
    expect(requests.at(-1)).toEqual({ status: "SENT", page: "1" });
    expect(
      screen.getAllByRole("button", { name: "Limpar filtros" })[0],
    ).toBeVisible();
  });

  it("says there are no orders yet when nothing is filtered", async () => {
    mockList(() => HttpResponse.json({ orders: [], page: 1, totalPages: 0 }));
    renderPortal("SELLER", "/pedidos");

    expect(await screen.findByText("Nenhum pedido ainda")).toBeVisible();
    expect(
      screen.queryByText("Nenhum pedido com esses filtros."),
    ).not.toBeInTheDocument();
    // With nothing to clear, neither the filters nor the empty state offer it.
    expect(
      screen.queryByRole("button", { name: "Limpar filtros" }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["network failure", () => HttpResponse.error()],
    ["500", () => HttpResponse.json({}, { status: 500 })],
    ["invalid response", () => HttpResponse.json({ orders: [first] })],
  ])(
    "shows a retry for %s and displays rows only after a successful read",
    async (_case, fail) => {
      let count = 0;
      mockList(() =>
        ++count === 1
          ? fail()
          : HttpResponse.json({
              orders: [first],
              page: 1,
              totalPages: 1,
            }),
      );
      renderPortal("SELLER", "/pedidos");
      expect(
        await screen.findByText("Não foi possível carregar os pedidos."),
      ).toBeVisible();
      expect(screen.queryByRole("row")).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole("button", { name: "Tentar de novo" }),
      );
      expect(await screen.findByText("70001")).toBeVisible();
    },
  );

  it("waits for a fresh list even when that URL already has cached rows", async () => {
    let complete!: () => void;
    const pending = new Promise<void>((resolve) => {
      complete = resolve;
    });
    server.use(
      http.get(endpoint, async () => {
        await pending;
        return HttpResponse.json({ orders: [second], page: 1, totalPages: 1 });
      }),
    );
    renderPortal("SELLER", "/pedidos", (cache) => {
      cache.setQueryData(["orders", "api", "list", { page: 1 }], {
        orders: [first],
        page: 1,
        totalPages: 1,
      });
    });
    try {
      expect(await screen.findByText("Carregando pedidos…")).toBeVisible();
      expect(screen.queryByText("70001")).not.toBeInTheDocument();
    } finally {
      complete();
    }
    expect(
      await within(await screen.findByRole("table")).findByText(
        second.customer.companyName,
      ),
    ).toBeVisible();
  });

  it("keeps the URL in charge during back, forward and a late list response", async () => {
    let complete!: () => void;
    const pending = new Promise<void>((resolve) => {
      complete = resolve;
    });
    const requests: string[] = [];
    let delaySent = true;
    server.use(
      http.get(endpoint, async ({ request }) => {
        const status = new URL(request.url).searchParams.get("status") ?? "";
        requests.push(status);
        if (status === "SENT" && delaySent) await pending;
        const orders = status === "SENT" ? [first] : [second];
        return HttpResponse.json({ orders, page: 1, totalPages: 1 });
      }),
    );
    const { router } = renderPortal("SELLER", "/pedidos?status=SENT");
    const user = userEvent.setup();
    try {
      await waitFor(() => expect(requests).toContain("SENT"));
      await user.selectOptions(
        screen.getByLabelText("Status"),
        "AWAITING_FINANCE",
      );
      expect(
        await within(await screen.findByRole("table")).findByText(
          second.customer.companyName,
        ),
      ).toBeVisible();
    } finally {
      delaySent = false;
      complete();
    }
    expect(screen.queryByText("70001")).not.toBeInTheDocument();
    await act(async () => {
      await router.navigate(-1);
    });
    expect(screen.getByLabelText("Status")).toHaveValue("SENT");
    expect(await screen.findByText("70001")).toBeVisible();
    await act(async () => {
      await router.navigate(1);
    });
    expect(screen.getByLabelText("Status")).toHaveValue("AWAITING_FINANCE");
    expect(
      await within(await screen.findByRole("table")).findByText(
        second.customer.companyName,
      ),
    ).toBeVisible();
    expect(router.state.location.search).toBe("?status=AWAITING_FINANCE");
    expect(screen.getByLabelText("Status")).toHaveValue("AWAITING_FINANCE");
  });

  it("shows a forbidden list without a retry action", async () => {
    mockList(() => HttpResponse.json({}, { status: 403 }));
    renderPortal("SELLER", "/pedidos");
    expect(
      await screen.findByText("Você não tem acesso aos pedidos."),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Tentar de novo" }),
    ).not.toBeInTheDocument();
  });

  it("shows detail items, ordered history, Portuguese actor fallback and credit", async () => {
    server.use(http.get(`${endpoint}/:id`, () => HttpResponse.json(detail)));
    renderPortal("SELLER", `/pedidos/${detail.id}`);
    expect(await screen.findByText("Cabo de teste")).toBeVisible();
    const items = screen.getByRole("region", { name: "Itens do pedido" });
    expect(within(items).getByText("P00012")).toBeVisible();
    expect(within(items).getByText("40 M", { exact: true })).toBeVisible();
    expect(within(items).getByText("R$ 18,90", { exact: true })).toBeVisible();
    expect(within(items).getAllByText(/^R\$\s*756,00$/)).toHaveLength(2);
    expect(within(items).getByText("Total")).toBeVisible();
    expect(screen.getByText("Para revisão")).toBeVisible();
    expect(screen.getByText("Crédito do cliente hoje")).toBeVisible();
    expect(screen.getByText(/^R\$\s*700,00$/)).toBeVisible();
    expect(screen.getByText("Passa do limite em")).toBeVisible();
    expect(screen.getByText(/^R\$\s*56,00$/)).toBeVisible();
    const history = screen.getByRole("heading", { name: "Histórico" });
    const entries = within(history.parentElement!).getAllByRole("listitem");
    expect(entries[0]).toHaveTextContent("Rascunho · Vendedor");
    expect(entries[1]).toHaveTextContent(
      "Bloqueado por crédito → Aguardando financeiro · Patrícia",
    );
    expect(entries[0]).toHaveTextContent("01/12 às 13h00");
    expect(entries[1]).toHaveTextContent("01/12 às 14h10");
    expect(entries[1]).toHaveTextContent("Observação: Análise <prioritária>");
    expect(
      screen.queryByText("Este pedido não está mais em montagem."),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["DRAFT", true],
    ["SENDING", false],
    ["SENT", false],
    ["SEND_ERROR", false],
    ["CREDIT_BLOCKED", true],
    ["AWAITING_FINANCE", true],
    ["APPROVED", false],
    ["REJECTED", false],
  ] as const)(
    "shows today's credit on a %s order only while credit still matters (%s)",
    async (status, shown) => {
      server.use(
        http.get(`${endpoint}/:id`, () =>
          HttpResponse.json({ ...detail, status }),
        ),
      );
      renderPortal("MANAGER", `/pedidos/${detail.id}`);
      expect(await screen.findByText("Cabo de teste")).toBeVisible();
      if (shown)
        expect(screen.getByText("Crédito do cliente hoje")).toBeVisible();
      else
        expect(
          screen.queryByText("Crédito do cliente hoje"),
        ).not.toBeInTheDocument();
    },
  );

  it.each([
    ["MANAGER", credit],
    ["FINANCE", credit],
    ["SELLER", null],
  ] as const)(
    "opens a draft read-only for %s when editing is unavailable",
    async (role, position) => {
      const unexpected: string[] = [];
      server.use(
        http.get(`${endpoint}/:id`, () =>
          HttpResponse.json({ ...detail, status: "DRAFT", credit: position }),
        ),
        http.get(`${origin}/api/v1/products`, ({ request }) => {
          unexpected.push(request.url);
          return HttpResponse.error();
        }),
        http.put(`${endpoint}/:id/items`, ({ request }) => {
          unexpected.push(request.url);
          return HttpResponse.error();
        }),
      );
      renderPortal(role, `/pedidos/${detail.id}`);
      expect(await screen.findByText("Cabo de teste")).toBeVisible();
      expect(screen.getAllByText("Rascunho").length).toBeGreaterThan(0);
      expect(
        screen.queryByRole("heading", { name: "Pedido em montagem" }),
      ).not.toBeInTheDocument();
      if (position === null)
        expect(
          screen.queryByText("Crédito do cliente hoje"),
        ).not.toBeInTheDocument();
      expect(unexpected).toEqual([]);
    },
  );

  it("shows a seller's draft editor with the status history of the draft", async () => {
    server.use(
      http.get(`${endpoint}/:id`, () =>
        HttpResponse.json({
          ...detail,
          status: "DRAFT",
          history: [
            {
              fromStatus: null,
              toStatus: "DRAFT",
              changedBy: { name: "Patrícia Lins", role: "SELLER" },
              changedAt: "2026-12-01T16:00:00.000Z",
              note: null,
            },
          ],
        }),
      ),
    );
    renderPortal("SELLER", `/pedidos/${detail.id}`);

    expect(
      await screen.findByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    const history = screen.getByRole("heading", { name: "Histórico" });
    const entries = within(history.parentElement!).getAllByRole("listitem");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toHaveTextContent("Rascunho · Patrícia Lins");
  });

  it.each(["ADMIN", null] as const)(
    "does not request the order list as %s",
    async (role) => {
      const requests = mockList();
      renderPortal(role, "/pedidos");
      if (role) {
        await screen.findByRole("heading", {
          name: "Você não tem acesso a esta página",
        });
      } else {
        await screen.findByRole("button", { name: /entrar/i });
      }
      expect(requests).toEqual([]);
    },
  );
});

describe("draft not sent notice on the list", () => {
  const notice =
    "Este rascunho fica salvo, mas ainda não é enviado à DistriLux: o envio pelo portal entra na próxima versão. Envie o pedido pelo canal de sempre.";

  it("no longer tells a seller in Meus pedidos that drafts are not sent", async () => {
    mockList();
    renderPortal("SELLER", "/pedidos");
    await screen.findByRole("table");
    // Sending is on since 12/12; only the order page follows the server.
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it.each(["MANAGER", "FINANCE"] as const)(
    "does not show the notice to %s",
    async (role) => {
      mockList();
      renderPortal(role, "/pedidos");
      await screen.findByRole("table");
      expect(screen.queryByText(notice)).not.toBeInTheDocument();
    },
  );

  it("does not show the notice with sample orders", async () => {
    modes.orders = "example";
    modes.customers = "example";
    renderPortal("SELLER", "/pedidos");
    await screen.findByRole("table");
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });
});

describe("clearing filters", () => {
  const clearButton = () =>
    screen.queryByRole("button", { name: "Limpar filtros" });

  it("is offered only while a filter is applied", async () => {
    const requests = mockList();
    const { router } = renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    expect(clearButton()).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Status"), "SENT");
    await waitFor(() => expect(clearButton()).toBeVisible());
    await user.click(clearButton()!);

    await waitFor(() => expect(requests.at(-1)).toEqual({ page: "1" }));
    expect(router.state.location.search).toBe("");
    expect(clearButton()).not.toBeInTheDocument();
    expect(screen.getByLabelText("Status")).toHaveFocus();
  });

  it.each([
    ["a customer", "/pedidos?customer=C0007"],
    ["a seller", "/pedidos?seller=Nilo"],
  ])("is offered for %s in the address", async (_, path) => {
    mockList();
    renderPortal("MANAGER", path);
    await screen.findByRole("table");
    expect(clearButton()).toBeVisible();
  });

  it.each(["Buscar cliente", "Vendedor"])(
    "is offered for text typed in %s and empties it",
    async (field) => {
      mockList();
      mockCustomerSearch();
      renderPortal("MANAGER", "/pedidos");
      const user = userEvent.setup();
      await screen.findByRole("table");
      await user.type(screen.getByLabelText(field), "Nilo");
      await user.click(clearButton()!);
      expect(screen.getByLabelText(field)).toHaveValue("");
      expect(clearButton()).not.toBeInTheDocument();
      expect(screen.getByLabelText("Status")).toHaveFocus();
    },
  );
});

describe("the approved board", () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    [
      "SELLER",
      "Acompanhe os seus pedidos, o status de cada um e o número no ERP.",
    ],
    [
      "MANAGER",
      "Acompanhe os pedidos da equipe, o status de cada um e o número no ERP.",
    ],
    [
      "FINANCE",
      "Acompanhe os pedidos da equipe, o status de cada um e o número no ERP.",
    ],
  ] as const)("heads the list of %s", async (role, subtitle) => {
    // 8 December in UTC, still the 7th in Recife.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 8, 1) });
    mockList();
    renderPortal(role, "/pedidos");
    await screen.findByRole("table");
    expect(screen.getByText("Pedidos · atualizado em 07/12")).toBeVisible();
    expect(screen.getByText(subtitle)).toBeVisible();
  });

  it.each([
    [
      "MANAGER",
      ["Cliente", "Data e hora", "Total", "Status", "Nº ERP", "Vendedor"],
    ],
    ["SELLER", ["Cliente", "Data e hora", "Total", "Status", "Nº ERP"]],
  ] as const)("orders the columns of %s", async (role, columns) => {
    mockList();
    renderPortal(role, "/pedidos");
    const table = await screen.findByRole("table");
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual([...columns, "Pedido"]);
    expect(within(table).getAllByText("Ver pedido")[0]).toBeVisible();
  });

  it("names each filter and shows what it accepts", async () => {
    mockList();
    renderPortal("MANAGER", "/pedidos");
    await screen.findByRole("table");
    const filters = within(
      screen.getByRole("form", { name: "Filtros de pedidos" }),
    );
    expect(filters.getByLabelText("Buscar cliente")).toHaveAttribute(
      "placeholder",
      "Nome, código ou CNPJ do cliente",
    );
    expect(filters.getByLabelText("Vendedor")).toHaveAttribute(
      "placeholder",
      "Código, ex.: V001",
    );
    expect(filters.getByLabelText("Status")).toHaveDisplayValue(
      "Todos os status",
    );
  });

  it("marks only orders awaiting finance or with a send error", async () => {
    const statuses = [
      "DRAFT",
      "SENDING",
      "SENT",
      "SEND_ERROR",
      "CREDIT_BLOCKED",
      "AWAITING_FINANCE",
      "APPROVED",
      "REJECTED",
    ];
    mockList(() =>
      HttpResponse.json({
        orders: statuses.map((status, index) => ({
          ...first,
          id: detail.id.replace(/b$/, String(index)),
          status,
        })),
        page: 1,
        totalPages: 1,
      }),
    );
    renderPortal("MANAGER", "/pedidos");
    const [, ...rows] = within(await screen.findByRole("table")).getAllByRole(
      "row",
    );
    expect(
      statuses.filter((_, index) => rows[index].dataset.attention === "true"),
    ).toEqual(["SEND_ERROR", "AWAITING_FINANCE"]);
  });

  it("emphasizes the total in two degrees", async () => {
    const totals = [600000, 600001, 2000000, 2000001];
    mockList(() =>
      HttpResponse.json({
        orders: totals.map((totalCents, index) => ({
          ...first,
          id: detail.id.replace(/b$/, String(index)),
          totalCents,
        })),
        page: 1,
        totalPages: 1,
      }),
    );
    renderPortal("SELLER", "/pedidos");
    const table = await screen.findByRole("table");
    expect(
      [/6\.000,00/, /6\.000,01/, /20\.000,00/, /20\.000,01/].map(
        (total) => within(table).getByText(total).dataset.degree,
      ),
    ).toEqual(["0", "1", "1", "2"]);
  });
});

describe("seller column", () => {
  it.each(["MANAGER", "FINANCE"] as const)(
    "shows %s which seller each order belongs to",
    async (role) => {
      mockList();
      renderPortal(role, "/pedidos");
      const table = await screen.findByRole("table");
      expect(
        within(table).getByRole("columnheader", { name: "Vendedor" }),
      ).toBeInTheDocument();
      const [, firstRow, secondRow] = within(table).getAllByRole("row");
      expect(within(firstRow).getByText(first.seller)).toBeVisible();
      expect(within(secondRow).getByText(second.seller)).toBeVisible();
    },
  );

  it("does not show a seller their own code in a column", async () => {
    mockList();
    renderPortal("SELLER", "/pedidos");
    const table = await screen.findByRole("table");
    expect(
      within(table).queryByRole("columnheader", { name: "Vendedor" }),
    ).not.toBeInTheDocument();
    expect(within(table).queryByText(first.seller)).not.toBeInTheDocument();
  });
});

describe("filters applied on change", () => {
  async function chooseFilters(user: ReturnType<typeof userEvent.setup>) {
    await user.selectOptions(screen.getByLabelText("Status"), "SENT");
    await user.type(screen.getByLabelText("Vendedor"), "Nilo");
  }

  function expectChosenFilters() {
    expect(screen.getByLabelText("Status")).toHaveValue("SENT");
    expect(screen.getByLabelText("Vendedor")).toHaveValue("Nilo");
  }

  async function expectSellerApplied(
    requests: Record<string, string>[],
    expected: Record<string, string>,
  ) {
    await waitFor(() =>
      expect(requests).toContainEqual({
        status: "SENT",
        seller: "Nilo",
        ...expected,
      }),
    );
  }

  it("applies a seller after a pause and keeps it when a customer is chosen by search", async () => {
    const requests = mockList();
    mockCustomerSearch();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await chooseFilters(user);
    await user.type(screen.getByLabelText("Buscar cliente"), "Suape");
    const [row] = await findFoundCustomer(second.customer.companyName);
    await user.click(row!);
    expectChosenFilters();
    await expectSellerApplied(requests, { customer: "C0008", page: "1" });
    expectChosenFilters();
  });

  it("keeps a filter changed in the same moment as the customer choice", async () => {
    const requests = mockList();
    mockCustomerSearch();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Buscar cliente"), "Suape");
    const [suggestion] = await findFoundCustomer(second.customer.companyName);

    // Both changes reach the page before it renders again, as when a seller
    // that settles and a customer that is chosen fall in the same instant:
    // each must build on the other, not on the filters of the last render.
    act(() => {
      fireEvent.change(screen.getByLabelText("Status"), {
        target: { value: "SENT" },
      });
      fireEvent.click(suggestion!);
    });

    await waitFor(() =>
      expect(requests).toContainEqual({
        customer: "C0008",
        status: "SENT",
        page: "1",
      }),
    );
    expect(screen.getByLabelText("Status")).toHaveValue("SENT");
  });

  it("applies a filter again after another navigation replaced it", async () => {
    const requests = mockList();
    const { router } = renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Status"), {
        target: { value: "SENT" },
      });
      await router.navigate("/pedidos");
    });
    expect(router.state.location.search).toBe("");
    expect(screen.getByLabelText("Status")).toHaveValue("");

    await user.selectOptions(screen.getByLabelText("Status"), "SENT");
    await waitFor(() =>
      expect(requests).toContainEqual({ status: "SENT", page: "1" }),
    );
    expect(screen.getByLabelText("Status")).toHaveValue("SENT");
  });

  it("keeps the chosen status and seller when a customer name in the table is chosen", async () => {
    const requests = mockList();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await chooseFilters(user);
    // The rows reload when the seller applies, so find them again.
    await user.click(
      within(await screen.findByRole("table")).getByRole("button", {
        name: new RegExp(first.customer.companyName),
      }),
    );
    expectChosenFilters();
    await expectSellerApplied(requests, { customer: "C0007", page: "1" });
    expectChosenFilters();
  });

  it("keeps the chosen status and seller when the page changes", async () => {
    const requests = mockList((params) =>
      HttpResponse.json({
        orders: [first],
        page: Number(params.page),
        totalPages: 3,
      }),
    );
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await chooseFilters(user);
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({ status: "SENT", page: "2" }),
      ),
    );
    expectChosenFilters();
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({ status: "SENT", seller: "Nilo" }),
      ),
    );
    expectChosenFilters();
  });

  it("applies a typed seller at once with Enter", async () => {
    const requests = mockList();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Vendedor"), "Nilo{Enter}");
    expect(requests.at(-1)).toEqual({ seller: "Nilo", page: "1" });
  });

  it("restores the previous status with the browser back button", async () => {
    const requests = mockList();
    const { router } = renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await user.selectOptions(screen.getByLabelText("Status"), "SENT");
    await user.selectOptions(screen.getByLabelText("Status"), "SEND_ERROR");
    await waitFor(() =>
      expect(requests.at(-1)).toEqual({ status: "SEND_ERROR", page: "1" }),
    );
    await act(async () => {
      await router.navigate(-1);
    });
    expect(router.state.location.search).toBe("?status=SENT");
    expect(screen.getByLabelText("Status")).toHaveValue("SENT");
  });
});

describe("customer names filter the list", () => {
  const hint = "Escolha o nome de um cliente para ver só os pedidos dele.";

  it("says that a customer name filters and names the action", async () => {
    mockList();
    renderPortal("SELLER", "/pedidos");
    const table = await screen.findByRole("table");
    expect(screen.getByText(hint)).toBeVisible();
    expect(
      within(table).getByRole("button", {
        name: `Filtrar pedidos de ${first.customer.companyName}`,
      }),
    ).toBeVisible();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("does not explain customer names when there are no rows", async () => {
    mockList((params) =>
      HttpResponse.json({
        orders: [],
        page: Number(params.page),
        totalPages: 0,
      }),
    );
    renderPortal("SELLER", "/pedidos");
    await screen.findByText("Nenhum pedido ainda");
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
  });
});

describe("customer name search shows orders in the table", () => {
  const cambara = first.customer;
  const suape = second.customer;
  // Seven customers make three groups (3, 3 and 1); each has six orders, so a
  // group fills more than a page and every page is read only when opened.
  const perCustomer = 6;
  const many = Array.from({ length: 2 * group + 1 }, (_, index) => ({
    code: `C${String(101 + index).padStart(4, "0")}`,
    companyName: `Elétrica Filial ${index + 1}`,
  }));
  const groupOf = (code: string) =>
    Math.floor(many.findIndex((customer) => customer.code === code) / group);
  /** The ERP number that names an order of the customer `code` in a row. */
  const erp = (code: string, index: number) =>
    Number(code.slice(1)) * 100 + index;

  // The second group's orders are the newest, then the third's, then the
  // first's: each new group brings orders newer than some already shown.
  function manyOrders(params: Record<string, string>) {
    const customerIndex = many.findIndex(
      ({ code }) => code === params.customer,
    );
    const customer = many[customerIndex]!;
    const rank = [0, 200, 100][groupOf(customer.code)]!;
    return HttpResponse.json({
      orders: Array.from({ length: perCustomer }, (_, index) => ({
        ...first,
        id: `0f104afd-213b-4d73-a857-d24f8c${customer.code.slice(1)}${String(index).padStart(2, "0")}`,
        customer,
        createdAt: new Date(
          Date.UTC(2026, 10, 1) +
            (rank + customerIndex * perCustomer + perCustomer - index) *
              3_600_000,
        ).toISOString(),
        erpOrderNumber: erp(customer.code, index),
      })),
      page: Number(params.page),
      totalPages: params.customer === "C0101" ? 3 : 1,
    });
  }

  function mockManyOrders() {
    return mockList((params) =>
      params.customer
        ? manyOrders(params)
        : HttpResponse.json({
            orders: [first, second],
            page: Number(params.page),
            totalPages: params.customer === undefined ? 3 : 1,
          }),
    );
  }

  /** The ERP numbers of the rows shown, in order. */
  function shownErpNumbers() {
    return within(screen.getByRole("table"))
      .getAllByRole("row")
      .slice(1)
      .map((row) =>
        within(row)
          .getByText(/\d{5,}$/)
          .textContent?.replace(/\D/g, ""),
      );
  }

  function resultsStatus() {
    return within(
      screen.getByRole("region", { name: "Resultados de pedidos" }),
    ).getByRole("status");
  }

  function customerRequests(requests: Record<string, string>[]) {
    return requests.filter((params) => params.customer);
  }

  it("lists the orders of customers found by part of the name, newest first", async () => {
    const requests = mockList();
    // The customers come in the other order: the rows follow the dates.
    const searches = mockCustomerSearch([suape, cambara]);
    renderPortal("SELLER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    expect(requests).toHaveLength(1);

    await user.type(screen.getByLabelText("Buscar cliente"), "ri");
    expect(await screen.findByText("Buscando pedidos…")).toBeVisible();
    expect(
      await screen.findByText("2 pedidos de clientes com “ri”."),
    ).toBeVisible();
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(within(rows[1]!).getByText(cambara.companyName)).toBeVisible();
    expect(within(rows[1]!).getByText("70001")).toBeVisible();
    expect(within(rows[2]!).getByText(suape.companyName)).toBeVisible();
    expect(within(rows[2]!).getByText("Sem número do ERP")).toBeInTheDocument();
    expect(searches).toEqual(["ri"]);
    // One request per customer found, first page only, and no plain list.
    expect(requests.slice(1)).toEqual([
      { customer: "C0008", page: "1" },
      { customer: "C0007", page: "1" },
    ]);
    expect(
      screen.queryByRole("navigation", { name: "Paginação de pedidos" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/primeiros clientes/)).not.toBeInTheDocument();
  });

  it("pages fifteen orders at a time, reading a group only when a page needs it", async () => {
    const requests = mockManyOrders();
    mockCustomerSearch(many);
    const { router } = renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");

    await user.type(screen.getByLabelText("Buscar cliente"), "Elétrica");
    expect(
      await screen.findByText(
        "Alguns clientes têm mais pedidos: escolha o nome do cliente para ver todos.",
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();
    // The first group brings 18 orders: more than a page, so it is enough.
    expect(resultsStatus()).toHaveTextContent(
      `Pelo menos ${group * perCustomer} pedidos de clientes com “Elétrica” · pedidos 1–${pageSize}.`,
    );
    expect(screen.queryByText(/clientes \d/)).not.toBeInTheDocument();
    expect(screen.queryByText(/pode haver outros/)).not.toBeInTheDocument();
    const firstPage = shownErpNumbers();
    expect(firstPage).toHaveLength(pageSize);
    expect(customerRequests(requests)).toEqual(
      many.slice(0, group).map(({ code }) => ({ customer: code, page: "1" })),
    );
    const pagination = screen.getByRole("navigation", {
      name: "Paginação de pedidos",
    });
    expect(
      within(pagination).getByText("Página 1 de pelo menos 2"),
    ).toBeVisible();
    expect(
      within(pagination).getByRole("button", { name: "Anterior" }),
    ).toHaveAttribute("aria-disabled", "true");

    // The next page reads only the next group and keeps the address.
    await user.click(
      within(pagination).getByRole("button", { name: "Próxima" }),
    );
    const results = screen.getByRole("region", {
      name: "Resultados de pedidos",
    });
    expect(results).toHaveFocus();
    expect(
      await screen.findByText(
        "Página 2 de pelo menos 3",
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();
    expect(resultsStatus()).toHaveTextContent(
      `Pelo menos ${2 * group * perCustomer} pedidos de clientes com “Elétrica” · pedidos ${pageSize + 1}–${2 * pageSize}.`,
    );
    expect(customerRequests(requests).slice(group)).toEqual(
      many
        .slice(group, 2 * group)
        .map(({ code }) => ({ customer: code, page: "1" })),
    );
    // The second group is newer: it fills the second page, newest first, and
    // the first page keeps its rows.
    expect(shownErpNumbers()).toEqual(
      many
        .slice(group, 2 * group)
        .reverse()
        .flatMap(({ code }) =>
          Array.from({ length: perCustomer }, (_, index) =>
            String(erp(code, index)),
          ),
        )
        .slice(0, pageSize),
    );
    expect(router.state.location.search).toBe("");

    // The last page reads the last group and the total is now exact.
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    const total = many.length * perCustomer;
    expect(
      await screen.findByText(`Página 3 de 3`, {}, { timeout: 4000 }),
    ).toBeVisible();
    expect(resultsStatus()).toHaveTextContent(
      `${total} pedidos de clientes com “Elétrica” · pedidos ${2 * pageSize + 1}–${total}.`,
    );
    expect(shownErpNumbers()).toHaveLength(total - 2 * pageSize);
    expect(customerRequests(requests)).toHaveLength(many.length);
    expect(screen.getByRole("button", { name: "Próxima" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    // Going back shows the same pages again without asking the server.
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(await screen.findByText("Página 2 de 3")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(await screen.findByText("Página 1 de 3")).toBeVisible();
    expect(results).toHaveFocus();
    expect(shownErpNumbers()).toEqual(firstPage);
    expect(resultsStatus()).toHaveTextContent(
      `${total} pedidos de clientes com “Elétrica” · pedidos 1–${pageSize}.`,
    );
    expect(customerRequests(requests)).toHaveLength(many.length);

    // The customer's name opens all of their orders, page by page.
    const listRequests = requests.length;
    await user.click(
      within(screen.getByRole("table")).getAllByRole("button", {
        name: "Filtrar pedidos de Elétrica Filial 1",
      })[0]!,
    );
    expect(await screen.findByText("Página 1 de 3")).toBeVisible();
    expect(router.state.location.search).toBe("?customer=C0101");
    expect(screen.getByLabelText("Buscar cliente")).toHaveValue("");
    expect(screen.getByText("Cliente: Elétrica Filial 1")).toBeVisible();
    expect(requests.slice(listRequests)).toEqual([
      { customer: "C0101", page: "1" },
    ]);
  });

  it("goes back to the first page of the search when the name or status changes", async () => {
    const requests = mockManyOrders();
    mockCustomerSearch(many);
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    const search = screen.getByLabelText("Buscar cliente");

    await user.type(search, "Elé");
    await screen.findByText("Página 1 de pelo menos 2", {}, { timeout: 4000 });
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await screen.findByText("Página 2 de pelo menos 3", {}, { timeout: 4000 });
    expect(customerRequests(requests)).toHaveLength(2 * group);

    await user.selectOptions(screen.getByLabelText("Status"), "SENT");
    expect(
      await screen.findByText(
        "Página 1 de pelo menos 2",
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();
    // Only the first group again, now with the status.
    expect(customerRequests(requests).slice(2 * group)).toEqual(
      many
        .slice(0, group)
        .map(({ code }) => ({ customer: code, status: "SENT", page: "1" })),
    );
    expect(resultsStatus()).toHaveTextContent(`pedidos 1–${pageSize}.`);

    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await screen.findByText("Página 2 de pelo menos 3", {}, { timeout: 4000 });
    // The same customers with the same status: the groups read are reused.
    const before = requests.length;
    await user.type(search, "t");
    expect(
      await screen.findByText(
        "Página 1 de pelo menos 3",
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();
    expect(resultsStatus()).toHaveTextContent(
      `Pelo menos ${2 * group * perCustomer} pedidos de clientes com “Elét” · pedidos 1–${pageSize}.`,
    );
    expect(customerRequests(requests.slice(before))).toEqual([]);
  });

  it("reads further groups until a page is full and says a search may have left customers out", async () => {
    // Twenty customers with one order each: the first page needs six groups
    // (18 orders) to know there is a second one.
    const twenty = Array.from({ length: 20 }, (_, index) => ({
      code: `C${String(201 + index).padStart(4, "0")}`,
      companyName: `Elétrica Loja ${index + 1}`,
    }));
    const requests = mockList((params) => {
      const index = twenty.findIndex(({ code }) => code === params.customer);
      return HttpResponse.json({
        orders:
          index >= 0
            ? [
                {
                  ...first,
                  id: `0f104afd-213b-4d73-a857-d24f8c04${String(index).padStart(4, "0")}`,
                  customer: twenty[index],
                  createdAt: new Date(
                    Date.UTC(2026, 10, 1) + (20 - index) * 3_600_000,
                  ).toISOString(),
                  erpOrderNumber: 50000 + index,
                },
              ]
            : [first, second],
        page: Number(params.page),
        totalPages: 1,
      });
    });
    mockCustomerSearch(twenty);
    renderPortal("SELLER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");

    await user.type(screen.getByLabelText("Buscar cliente"), "Loja");
    expect(
      await screen.findByText(
        "A busca traz até 20 clientes e pode haver outros com esse nome. Refine a busca se não achar o cliente.",
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();
    expect(screen.getByText("Página 1 de pelo menos 2")).toBeVisible();
    expect(resultsStatus()).toHaveTextContent(
      `Pelo menos 18 pedidos de clientes com “Loja” · pedidos 1–${pageSize}.`,
    );
    expect(customerRequests(requests)).toEqual(
      twenty
        .slice(0, 6 * group)
        .map(({ code }) => ({ customer: code, page: "1" })),
    );

    await user.click(screen.getByRole("button", { name: "Próxima" }));
    expect(
      await screen.findByText("Página 2 de 2", {}, { timeout: 4000 }),
    ).toBeVisible();
    expect(resultsStatus()).toHaveTextContent(
      `20 pedidos de clientes com “Loja” · pedidos ${pageSize + 1}–20.`,
    );
    expect(customerRequests(requests).slice(6 * group)).toEqual(
      twenty
        .slice(6 * group)
        .map(({ code }) => ({ customer: code, page: "1" })),
    );
    expect(screen.getByRole("button", { name: "Próxima" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("offers a retry when a further group fails and reads only that group again", async () => {
    let failSecondGroup = true;
    const requests = mockList((params) =>
      failSecondGroup && params.customer && groupOf(params.customer) === 1
        ? HttpResponse.json({}, { status: 500 })
        : params.customer
          ? manyOrders(params)
          : HttpResponse.json({ orders: [first], page: 1, totalPages: 1 }),
    );
    mockCustomerSearch(many);
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");

    await user.type(screen.getByLabelText("Buscar cliente"), "Elé");
    await screen.findByText("Página 1 de pelo menos 2", {}, { timeout: 4000 });
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    const alert = await screen.findByRole("alert", {}, { timeout: 4000 });
    expect(alert).toHaveTextContent("Não foi possível buscar os pedidos.");
    expect(customerRequests(requests)).toHaveLength(2 * group);

    failSecondGroup = false;
    await user.click(
      within(alert).getByRole("button", { name: "Tentar de novo" }),
    );
    expect(
      await screen.findByText(
        "Página 2 de pelo menos 3",
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();
    expect(customerRequests(requests).slice(2 * group)).toEqual(
      many
        .slice(group, 2 * group)
        .map(({ code }) => ({ customer: code, page: "1" })),
    );
  });

  it("keeps the chosen status and seller in every customer's request", async () => {
    const requests = mockList();
    mockCustomerSearch([suape, cambara]);
    renderPortal("MANAGER", "/pedidos?status=SENT&seller=Nilo");
    const user = userEvent.setup();
    await screen.findByRole("table");

    await user.type(screen.getByLabelText("Buscar cliente"), "Elé");
    await findFoundCustomer(suape.companyName);
    expect(customerRequests(requests)).toEqual([
      { customer: "C0008", status: "SENT", seller: "Nilo", page: "1" },
      { customer: "C0007", status: "SENT", seller: "Nilo", page: "1" },
    ]);

    await user.selectOptions(screen.getByLabelText("Status"), "DRAFT");
    await waitFor(() =>
      expect(customerRequests(requests).slice(2)).toEqual([
        { customer: "C0008", status: "DRAFT", seller: "Nilo", page: "1" },
        { customer: "C0007", status: "DRAFT", seller: "Nilo", page: "1" },
      ]),
    );
    expect(screen.getByLabelText("Buscar cliente")).toHaveValue("Elé");
  });

  it("replaces a chosen customer and goes back to the list when emptied", async () => {
    const requests = mockList();
    mockCustomerSearch([suape]);
    const { router } = renderPortal("SELLER", "/pedidos?customer=C0007");
    const user = userEvent.setup();
    await screen.findByText("Cliente: Oficina Cambará");
    const search = screen.getByLabelText("Buscar cliente");

    await user.type(search, "Suape");
    await findFoundCustomer(suape.companyName);
    expect(router.state.location.search).toBe("");
    expect(screen.queryByText(/Cliente:/)).not.toBeInTheDocument();

    await user.clear(search);
    expect(
      await screen.findByRole("navigation", { name: "Paginação de pedidos" }),
    ).toBeVisible();
    expect(requests.at(-1)).toEqual({ page: "1" });
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(
      3,
    );
  });

  it("says when no customer or no order matches and clears the search", async () => {
    const requests = mockList((params) =>
      HttpResponse.json({
        orders: params.customer ? [] : [first, second],
        page: Number(params.page),
        totalPages: params.customer ? 0 : 1,
      }),
    );
    let customers = [suape];
    server.use(
      http.get(`${origin}/api/v1/customers`, () =>
        HttpResponse.json({ customers: customers.map(customerFound) }),
      ),
    );
    renderPortal("SELLER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    const search = screen.getByLabelText("Buscar cliente");

    await user.type(search, "Suape");
    expect(
      await screen.findByText(
        "Nenhum pedido de cliente com esse nome.",
        {},
        {
          timeout: 4000,
        },
      ),
    ).toBeVisible();
    expect(customerRequests(requests)).toEqual([
      { customer: "C0008", page: "1" },
    ]);

    customers = [];
    await user.clear(search);
    await user.type(search, "Zzz");
    await waitFor(() =>
      expect(
        screen.getByText("Nenhum pedido de cliente com esse nome."),
      ).toBeVisible(),
    );
    expect(customerRequests(requests)).toHaveLength(1);

    const results = screen.getByRole("region", {
      name: "Resultados de pedidos",
    });
    await user.click(
      within(results).getByRole("button", { name: "Limpar filtros" }),
    );
    expect(search).toHaveValue("");
    expect(await screen.findByRole("table")).toBeVisible();
  });

  it("ignores one character and offers a retry when the search fails", async () => {
    let failOrders = true;
    const requests = mockList((params) =>
      params.customer && failOrders
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json({
            orders: params.customer ? [second] : [first, second],
            page: Number(params.page),
            totalPages: 1,
          }),
    );
    const searches = mockCustomerSearch();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    const search = screen.getByLabelText("Buscar cliente");

    await user.type(search, "S");
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(searches).toEqual([]);
    expect(screen.getByRole("table")).toBeVisible();

    await user.type(search, "uape");
    const alert = await screen.findByRole("alert", {}, { timeout: 4000 });
    expect(alert).toHaveTextContent("Não foi possível buscar os pedidos.");
    failOrders = false;
    await user.click(
      within(alert).getByRole("button", { name: "Tentar de novo" }),
    );
    await findFoundCustomer(second.customer.companyName);
    expect(customerRequests(requests)).toHaveLength(2);
  });

  it("says when the customer search fails", async () => {
    mockList();
    server.use(
      http.get(`${origin}/api/v1/customers`, () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    renderPortal("SELLER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Buscar cliente"), "Suape");
    expect(
      await screen.findByRole("alert", {}, { timeout: 4000 }),
    ).toHaveTextContent("Não foi possível buscar os pedidos.");
  });

  it("uses example customers and orders without HTTP", async () => {
    modes.orders = "example";
    modes.customers = "example";
    const requests = mockList();
    const searches = mockCustomerSearch();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    const table = await screen.findByRole("table");
    expect(within(table).getByText("70001")).toBeVisible();

    await user.type(screen.getByLabelText("Buscar cliente"), "Cambará");
    const [row] = await findFoundCustomer("Oficina Cambará Ltda");
    for (const name of within(screen.getByRole("table")).getAllByRole(
      "button",
      { name: /^Filtrar pedidos de / },
    )) {
      expect(name).toHaveAccessibleName(
        "Filtrar pedidos de Oficina Cambará Ltda",
      );
    }
    await user.click(row!);
    await user.type(screen.getByLabelText("Vendedor"), "Marina Teixeira");
    await user.selectOptions(screen.getByLabelText("Status"), "SENT");
    await waitFor(() =>
      expect(
        within(screen.getByRole("table")).getAllByRole("row"),
      ).toHaveLength(2),
    );
    expect(requests).toEqual([]);
    expect(searches).toEqual([]);
  });

  it("reads every group of example customers without HTTP", async () => {
    modes.orders = "example";
    modes.customers = "example";
    const requests = mockList();
    const searches = mockCustomerSearch();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");

    // The example customers this name finds have no orders: every group is
    // read, locally, before the search can say so.
    await user.type(screen.getByLabelText("Buscar cliente"), "Ltda");
    expect(
      await screen.findByText(
        "Nenhum pedido de cliente com esse nome.",
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();
    expect(screen.queryByText(/pelo menos/i)).not.toBeInTheDocument();
    expect(requests).toEqual([]);
    expect(searches).toEqual([]);
  });
});
