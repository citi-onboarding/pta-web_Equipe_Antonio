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
      orders: [first, second],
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

function mockCustomerSearch() {
  const searches: string[] = [];
  server.use(
    http.get(`${origin}/api/v1/customers`, ({ request }) => {
      searches.push(new URL(request.url).searchParams.get("search") ?? "");
      return HttpResponse.json({
        customers: [
          {
            ...second.customer,
            cnpj: "12345678000190",
            city: "Recife",
            state: "PE",
            seller: second.seller,
            hasOverdue: false,
            status: "ATIVO",
          },
        ],
      });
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

  it.each(["row"] as const)(
    "filters a seller's orders by customer from %s and combines the status",
    async () => {
      const requests = mockList((params) =>
        HttpResponse.json({
          orders: params.customer ? [second] : [first, second],
          page: Number(params.page),
          totalPages: 1,
        }),
      );
      renderPortal("SELLER", "/pedidos");
      const user = userEvent.setup();
      await screen.findByRole("table");
      await user.click(
        within(screen.getByRole("table")).getByRole("button", {
          name: `Filtrar pedidos de ${second.customer.companyName}`,
        }),
      );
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

  it("filters the loaded rows live by part of the customer name, ignoring accents and case", async () => {
    const requests = mockList();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    const search = screen.getByLabelText("Buscar cliente");
    await user.type(search, "e");
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(
      3,
    );
    await user.type(search, "LETRICA");
    await waitFor(() =>
      expect(
        within(screen.getByRole("table")).getAllByRole("row"),
      ).toHaveLength(2),
    );
    const table = screen.getByRole("table");
    expect(within(table).getByText(second.customer.companyName)).toBeVisible();
    expect(
      within(table).queryByText(first.customer.companyName),
    ).not.toBeInTheDocument();
    expect(requests.every((params) => !("customer" in params))).toBe(true);
    await user.clear(search);
    await user.type(search, "zzz");
    expect(
      await screen.findByText("Nenhum pedido de cliente com esse nome."),
    ).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("searches a customer name across every page and lists the matches together", async () => {
    const other = (n: number, name: string) => ({
      ...first,
      id: `0f104afd-213b-4d73-a857-d24f8c0480${n}${n}`,
      customer: { code: `C01${n}`, companyName: name },
    });
    const pages: Record<string, unknown[]> = {
      "1": [other(1, "Suape Norte"), other(2, "Padaria Alfa")],
      "2": [other(3, "Padaria Beta"), other(4, "Padaria Gama")],
      "3": [other(5, "Elétrica Suape"), other(6, "Padaria Delta")],
    };
    const requests = mockList((params) =>
      HttpResponse.json({
        orders: pages[params.page] ?? [],
        page: Number(params.page),
        totalPages: 3,
      }),
    );
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Buscar cliente"), "suape");
    expect(await screen.findByText("Elétrica Suape")).toBeVisible();
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(
      3,
    );
    const table = screen.getByRole("table");
    expect(within(table).getByText("Suape Norte")).toBeVisible();
    expect(within(table).getByText("Elétrica Suape")).toBeVisible();
    expect(requests.map((params) => params.page)).toEqual(
      expect.arrayContaining(["1", "2", "3"]),
    );
    expect(screen.getByText("Página 1 de 1")).toBeVisible();
  });

  it("paginates the matches locally when they exceed the page size", async () => {
    const row = (n: number) => ({
      ...first,
      id: `0f104afd-213b-4d73-a857-d24f8c0490${n}${n}`,
      customer: { code: `C02${n}`, companyName: `Suape ${n}` },
    });
    const pages: Record<string, unknown[]> = {
      "1": [row(1), row(2)],
      "2": [row(3), row(4)],
      "3": [row(5)],
    };
    mockList((params) =>
      HttpResponse.json({
        orders: pages[params.page] ?? [],
        page: Number(params.page),
        totalPages: 3,
      }),
    );
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Buscar cliente"), "suape");
    expect(await screen.findByText("Página 1 de 3")).toBeVisible();
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(
      3,
    );
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Página 2 de 3")).toBeVisible();
    expect(screen.getByText("Suape 3")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByText("Suape 5")).toBeVisible();
    expect(screen.getByRole("button", { name: "Próxima" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("filters example orders by customer name without HTTP", async () => {
    modes.orders = "example";
    mockList();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    const table = await screen.findByRole("table");
    const before = within(table).getAllByRole("row").length;
    expect(within(table).getByText("70001")).toBeVisible();
    await user.type(screen.getByLabelText("Buscar cliente"), "Cambará");
    await waitFor(() =>
      expect(
        within(screen.getByRole("table")).getAllByRole("row").length,
      ).toBeLessThan(before),
    );
    for (const row of within(screen.getByRole("table"))
      .getAllByRole("row")
      .slice(1))
      expect(row).toHaveTextContent(/Cambará/);
  });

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

  it("tells a seller at the top of Meus pedidos that drafts are not sent yet", async () => {
    mockList();
    renderPortal("SELLER", "/pedidos");
    await screen.findByRole("table");
    expect(screen.getByText(notice)).toBeVisible();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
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
      "Digite parte do nome do cliente",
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

  it("keeps status and seller while a customer name filters the rows", async () => {
    const requests = mockList();
    renderPortal("MANAGER", "/pedidos");
    const user = userEvent.setup();
    await screen.findByRole("table");
    await chooseFilters(user);
    await user.type(screen.getByLabelText("Buscar cliente"), "Suape");
    expectChosenFilters();
    await expectSellerApplied(requests, { page: "1" });
    expectChosenFilters();
    expect(screen.getByLabelText("Buscar cliente")).toHaveValue("Suape");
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
  const hint =
    "Digite parte do nome do cliente para buscar em todos os pedidos.";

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
