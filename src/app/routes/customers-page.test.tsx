import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { customerListItemFixture } from "@/features/customer-lookup/__tests__/customer-fixtures";
import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";
import type { PortalRole } from "../navigation";
import { PortalClientsContext } from "../session/portal-clients";
import { CustomersPage } from "./customers-page";

const mode = vi.hoisted(() => ({
  source: "api" as "api" | "example",
  noticesSource: "example" as "api" | "example",
  ordersSource: "example" as "api" | "example",
}));
vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_CUSTOMER_LOOKUP_SOURCE() {
        return mode.source;
      },
      get VITE_NOTICES_SOURCE() {
        return mode.noticesSource;
      },
      get VITE_ORDERS_SOURCE() {
        return mode.ordersSource;
      },
    },
  };
});

const url = "http://localhost:3001/api/v1/customers";
const noticesUrl = "http://localhost:3001/api/v1/notices";
const recentUrl = `${url}/recent`;
const recentEmpty =
  "Nenhum cliente recente. Busque um cliente pelo nome, código ou CNPJ.";
const shortHint = "Digite ao menos 2 caracteres para buscar.";
const userId = "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70";
const otherUserId = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const notice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";
const placeholder = "Buscar por nome, código ou CNPJ (com ou sem pontuação)";
const first = customerListItemFixture();
const second = {
  ...first,
  code: "EX-C-9002",
  companyName: "Cabos Jatobá Ltda",
  status: "BLOQUEADO",
  seller: "Nilo Serafim",
};

function renderPage(
  role: PortalRole = "MANAGER",
  path: string | { pathname: string; state: unknown } = "/clientes",
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0, staleTime: 60_000 } },
  });
  const protectedClient = createApiClient({
    baseUrl: "http://localhost:3001",
    getAuthHeaders: () => ({ Authorization: "Bearer test-token" }),
  });
  const publicClient = createApiClient({ baseUrl: "http://localhost:3001" });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={{ protectedClient, publicClient }}>
        <MemoryRouter initialEntries={[path]}>
          <LocationProbe />
          <CustomersPage role={role} userId={userId} />
        </MemoryRouter>
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return { queryClient, ...view };
}

function LocationProbe() {
  const location = useLocation();
  return (
    <>
      <output data-testid="router-location">
        {location.pathname}
        {location.search}
      </output>
      <output data-testid="router-state">
        {JSON.stringify(location.state ?? null)}
      </output>
    </>
  );
}

function serve(body: unknown = { customers: [first, second] }) {
  const requests: { url: string; authorization: string | null }[] = [];
  server.use(
    http.get(url, ({ request }) => {
      requests.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return HttpResponse.json(body as object);
    }),
  );
  return requests;
}

beforeEach(() => {
  mode.source = "api";
  mode.noticesSource = "example";
  mode.ordersSource = "example";
  server.use(http.get(recentUrl, () => HttpResponse.json({ customers: [] })));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

function scrollPageTo(top: number) {
  vi.spyOn(window, "scrollY", "get").mockReturnValue(top);
}

describe("recent customers", () => {
  const recentCustomers = [
    second,
    { ...first, hasOverdue: true },
    ...["Armazém", "Elétrica", "Depósito"].map((companyName, index) => ({
      ...first,
      companyName,
      code: `C00${index}`,
    })),
  ];

  it.each(["MANAGER", "SELLER", "FINANCE"] as const)(
    "preserves the authorized recent list for %s",
    async (role) => {
      const searchRequests = serve();
      const recentRequests: { url: string; authorization: string | null }[] =
        [];
      server.use(
        http.get(recentUrl, ({ request }) => {
          recentRequests.push({
            url: request.url,
            authorization: request.headers.get("authorization"),
          });
          return HttpResponse.json({ customers: recentCustomers });
        }),
      );
      renderPage(role);
      const recent = await screen.findByRole("region", { name: "Recentes" });
      await within(recent).findByRole("link", { name: first.companyName });
      expect(
        within(recent).getByRole("heading", { level: 2 }),
      ).toHaveTextContent("Recentes");
      expect(
        within(recent)
          .getAllByRole("heading", { level: 3 })
          .map((heading) => heading.textContent),
      ).toEqual(recentCustomers.map(({ companyName }) => companyName));
      expect(
        within(recent)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href")),
      ).toEqual(recentCustomers.map(({ code }) => `/clientes/${code}`));
      const badges = within(recent).getAllByText("Títulos vencidos");
      expect(badges).toHaveLength(1);
      const pitanga = within(recent).getByRole("region", {
        name: first.companyName,
      });
      expect(badges[0].closest("dd")).toBe(
        within(pitanga).getByText("Ativo").closest("dd"),
      );
      if (role === "SELLER") {
        expect(
          within(recent).queryByText(second.seller),
        ).not.toBeInTheDocument();
        expect(
          within(recent).queryByText(first.seller),
        ).not.toBeInTheDocument();
      } else {
        expect(within(recent).getByText(second.seller)).toBeVisible();
        expect(within(pitanga).getByText(first.seller)).toBeVisible();
      }
      expect(recentRequests).toEqual([
        { url: recentUrl, authorization: "Bearer test-token" },
      ]);
      expect(searchRequests).toEqual([]);
    },
  );

  it("replaces recent cards with search cards carrying the received badges", async () => {
    const customers = [
      { ...first, hasOverdue: true },
      { ...second, hasOverdue: true },
      recentCustomers[2],
    ];
    serve({ customers });
    renderPage();
    await userEvent.type(screen.getByRole("searchbox"), "pit");
    const pitanga = await screen.findByRole("region", {
      name: first.companyName,
    });
    expect(
      screen.queryByRole("region", { name: "Recentes" }),
    ).not.toBeInTheDocument();
    for (const [card, status] of [
      [pitanga, "Ativo"],
      [screen.getByRole("region", { name: second.companyName }), "Bloqueado"],
    ] as const) {
      expect(within(card).getByText("Títulos vencidos").closest("dd")).toBe(
        within(card).getByText(status).closest("dd"),
      );
    }
    expect(
      within(
        screen.getByRole("region", { name: customers[2].companyName }),
      ).queryByText("Títulos vencidos"),
    ).not.toBeInTheDocument();
  });

  it.each(["a", " a "])(
    "hides recent results for %j and brings them back on clearing",
    async (shortText) => {
      const searchRequests = serve();
      let recentRequests = 0;
      server.use(
        http.get(recentUrl, () => {
          recentRequests += 1;
          return HttpResponse.json({ customers: [first] });
        }),
      );
      renderPage();
      await screen.findByRole("link", { name: first.companyName });
      const input = screen.getByRole("searchbox");
      fireEvent.change(input, { target: { value: shortText } });
      expect(screen.queryByText(shortHint)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("region", { name: "Recentes" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(await screen.findByText(shortHint)).toBeVisible();
      expect(searchRequests).toEqual([]);
      expect(recentRequests).toBe(1);
      for (const value of ["   ", ""]) {
        fireEvent.change(input, { target: { value } });
        expect(screen.getByRole("region", { name: "Recentes" })).toBeVisible();
        expect(screen.queryByText(shortHint)).not.toBeInTheDocument();
      }
    },
  );

  it("shows recent loading and uses the recent empty message", async () => {
    let release = () => {};
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(recentUrl, async () => {
        await pending;
        return HttpResponse.json({ customers: [] });
      }),
    );
    renderPage();
    try {
      const recent = await screen.findByRole("region", { name: "Recentes" });
      expect(within(recent).getByText("Carregando…")).toBeVisible();
      release();
      expect(await within(recent).findByText(recentEmpty)).toBeVisible();
      expect(
        screen.queryByText("Nenhum cliente encontrado na sua busca."),
      ).not.toBeInTheDocument();
    } finally {
      release();
    }
  });

  it("keeps search usable after a recent failure and supports retry", async () => {
    let requests = 0;
    let recovered = false;
    server.use(
      http.get(recentUrl, () => {
        requests += 1;
        return recovered
          ? HttpResponse.json({ customers: [first] })
          : HttpResponse.json({}, { status: 500 });
      }),
    );
    serve({ customers: [second] });
    const { queryClient } = renderPage();
    const error = "Não foi possível carregar os dados.";
    expect(await screen.findByText(error)).toBeVisible();
    expect(requests).toBe(2);
    const user = userEvent.setup();
    const search = screen.getByRole("searchbox");
    await user.type(search, "cabos");
    expect(
      await screen.findByRole("link", { name: second.companyName }),
    ).toBeVisible();
    await user.clear(search);
    expect(await screen.findByText(error)).toBeVisible();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    recovered = true;
    const requestsBeforeRetry = requests;
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(requests).toBe(requestsBeforeRetry + 1);
  });

  it("does not request the recent list when restoring a remembered search", async () => {
    let recentRequests = 0;
    server.use(
      http.get(recentUrl, () => {
        recentRequests += 1;
        return HttpResponse.json({ customers: [second] });
      }),
    );
    serve({ customers: [first] });
    renderPage("MANAGER", {
      pathname: "/clientes",
      state: { customerSearch: "pit", userId },
    });
    expect(screen.getByRole("searchbox")).toHaveValue("pit");
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "Recentes" }),
    ).not.toBeInTheDocument();
    expect(recentRequests).toBe(0);
  });

  it.each([
    ["missing overdue flag", [{ ...second, hasOverdue: undefined }]],
    ["non-boolean overdue flag", [{ ...second, hasOverdue: "true" }]],
    ["six items", recentCustomers],
  ])(
    "rejects a recent response with %s without showing partial cards",
    async (_, invalidItems) => {
      let requests = 0;
      server.use(
        http.get(recentUrl, () => {
          requests += 1;
          return HttpResponse.json({ customers: [first, ...invalidItems] });
        }),
      );
      renderPage();
      expect(
        await screen.findByText("Não foi possível carregar os dados."),
      ).toBeVisible();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(requests).toBe(1);
    },
  );
});

describe("customer search page", () => {
  it("shows the seller's server notice, keeps it while searching, and opens its customer", async () => {
    mode.noticesSource = "api";
    const notices = {
      asOf: "2026-12-04",
      notices: [
        {
          kind: "contract_notice",
          title: "Prazo de aviso de contrato",
          detail:
            "Contrato EX-2026-031 da Obras Pitanga: avisar até 31/01/2027.",
          referenceDate: "2027-01-31",
          link: "/clientes/C-1",
        },
      ],
    };
    server.use(
      http.get(noticesUrl, () => HttpResponse.json(notices)),
      http.get(url, () => HttpResponse.json({ customers: [first] })),
    );

    renderPage("SELLER");

    const region = await screen.findByRole("region", {
      name: "1 contrato pede aviso",
    });
    const noticeLink = within(region).getByRole("link", {
      name: notices.notices[0].detail,
    });
    expect(noticeLink).toHaveAttribute("href", "/clientes/C-1");

    await userEvent.type(screen.getByPlaceholderText(placeholder), "pitanga");
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(
      screen.getByRole("region", { name: "1 contrato pede aviso" }),
    ).toBeVisible();

    await userEvent.click(noticeLink);
    expect(screen.getByTestId("router-location")).toHaveTextContent(
      "/clientes/C-1",
    );
  });

  it("renders an untrusted notice destination as text", async () => {
    mode.noticesSource = "api";
    const detail = "Contrato EX-2026-031: avisar até 31/01/2027.";
    server.use(
      http.get(noticesUrl, () =>
        HttpResponse.json({
          asOf: "2026-12-04",
          notices: [
            {
              kind: "contract_notice",
              title: "Prazo de aviso de contrato",
              detail,
              referenceDate: "2027-01-31",
              link: "javascript:alert(1)",
            },
          ],
        }),
      ),
    );

    renderPage("SELLER");

    const region = await screen.findByRole("region", {
      name: "1 contrato pede aviso",
    });
    expect(within(region).getByText(detail)).toBeVisible();
    expect(within(region).queryByRole("link")).toBeNull();
  });

  it("S3-45-A2 tells the seller the notices failed, keeps search usable and retries", async () => {
    mode.noticesSource = "api";
    const detail =
      "Contrato EX-2026-031 da Obras Pitanga: avisar até 31/01/2027.";
    let noticeRequests = 0;
    let recovered = false;
    server.use(
      http.get(noticesUrl, () => {
        noticeRequests += 1;
        return recovered
          ? HttpResponse.json({
              asOf: "2026-12-04",
              notices: [
                {
                  kind: "contract_notice",
                  title: "Prazo de aviso de contrato",
                  detail,
                  referenceDate: "2027-01-31",
                  link: "/clientes/C-1",
                },
              ],
            })
          : HttpResponse.json({}, { status: 500 });
      }),
      http.get(url, () => HttpResponse.json({ customers: [first] })),
    );

    const { queryClient } = renderPage("SELLER");

    expect(
      await screen.findByText("Não foi possível carregar os avisos"),
    ).toBeVisible();
    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText(placeholder), "pitanga");
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(
      screen.getByText("Não foi possível carregar os avisos"),
    ).toBeVisible();

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    recovered = true;
    const requestsBeforeRetry = noticeRequests;
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

    const region = await screen.findByRole("region", {
      name: "1 contrato pede aviso",
    });
    expect(within(region).getByText(detail)).toBeVisible();
    expect(noticeRequests).toBe(requestsBeforeRetry + 1);
    expect(
      screen.queryByText("Não foi possível carregar os avisos"),
    ).toBeNull();
    expect(screen.getByRole("link", { name: first.companyName })).toBeVisible();
  });

  it.each([
    ["API customers with sample notices", "api", "example"],
    ["sample customers with API notices", "example", "api"],
  ] as const)(
    "does not show or request notices for %s",
    async (_label, customerSource, noticeSource) => {
      mode.source = customerSource;
      mode.noticesSource = noticeSource;
      let noticeRequests = 0;
      server.use(
        http.get(noticesUrl, () => {
          noticeRequests += 1;
          return HttpResponse.json({ asOf: "2026-12-04", notices: [] });
        }),
      );

      renderPage("SELLER");

      expect(
        screen.getByRole("heading", { level: 1, name: "Clientes" }),
      ).toBeVisible();
      expect(
        screen.queryByRole("region", { name: /contrato.*pede aviso/ }),
      ).toBeNull();
      expect(noticeRequests).toBe(0);
    },
  );

  it("matches API notices to the seller's API source forced by API orders", async () => {
    mode.source = "example";
    mode.ordersSource = "api";
    mode.noticesSource = "api";
    let noticeRequests = 0;
    server.use(
      http.get(noticesUrl, () => {
        noticeRequests += 1;
        return HttpResponse.json({
          asOf: "2026-12-04",
          notices: [
            {
              kind: "contract_notice",
              title: "Prazo de aviso de contrato",
              detail: "Contrato EX-2026-031: avisar até 31/01/2027.",
              referenceDate: "2027-01-31",
              link: "/clientes/C-1",
            },
          ],
        });
      }),
    );

    renderPage("SELLER");

    expect(
      await screen.findByRole("region", { name: "1 contrato pede aviso" }),
    ).toBeVisible();
    expect(noticeRequests).toBe(1);
  });

  it("does not request or show notices for FINANCE on the customer page", async () => {
    mode.noticesSource = "api";
    let noticeRequests = 0;
    server.use(
      http.get(noticesUrl, () => {
        noticeRequests += 1;
        return HttpResponse.json({
          asOf: "2026-12-04",
          notices: [
            {
              kind: "contract_notice",
              title: "Prazo de aviso de contrato",
              detail: "Contrato EX-2026-031: avisar até 31/01/2027.",
              referenceDate: "2027-01-31",
              link: "/contratos",
            },
          ],
        });
      }),
    );

    renderPage("FINANCE");

    expect(
      screen.getByRole("heading", { level: 1, name: "Clientes" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("region", { name: /contrato.*pede aviso/ }),
    ).toBeNull();
    expect(noticeRequests).toBe(0);
  });

  it("does not request notices on the manager's customer page", async () => {
    mode.noticesSource = "api";
    const requested: string[] = [];
    const onRequest = ({ request }: { request: Request }) => {
      requested.push(request.url);
    };
    server.events.on("request:start", onRequest);
    server.use(
      http.get(noticesUrl, () =>
        HttpResponse.json({ asOf: "2026-12-04", notices: [] }),
      ),
    );

    renderPage("MANAGER");

    expect(
      screen.getByRole("heading", { level: 1, name: "Clientes" }),
    ).toBeVisible();
    expect(requested).not.toContain(noticesUrl);
    expect(
      screen.queryByRole("heading", { name: /contrato pede aviso/ }),
    ).toBeNull();

    server.events.removeListener("request:start", onRequest);
  });

  it.each(["SELLER", "MANAGER", "FINANCE"] as const)(
    "shows the accessible search and the board's heading for %s",
    (role) => {
      // 8 December in UTC, still the 7th in Recife.
      vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 8, 1) });
      renderPage(role);
      expect(screen.getByText("Cadastro · situação em 07/12")).toBeVisible();
      expect(
        screen.getByRole("heading", { level: 1, name: "Clientes" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Busque um cliente para ver a ficha, o limite disponível e os títulos vencidos.",
        ),
      ).toBeVisible();
      expect(
        screen.queryByText(/Mostrando só a sua carteira|todas as carteiras/),
      ).not.toBeInTheDocument();
      expect(screen.getByPlaceholderText(placeholder)).toHaveAccessibleName();
      expect(
        screen.queryByText("Digite ao menos 2 caracteres para buscar."),
      ).not.toBeInTheDocument();
    },
  );

  it.each(["SELLER", "MANAGER"] as const)(
    "renders result cards for %s without credit figures",
    async (role) => {
      const requests = serve();
      renderPage(role);
      await userEvent.type(screen.getByPlaceholderText(placeholder), "pitanga");
      const link = await screen.findByRole("link", { name: first.companyName });
      expect(link).toHaveAttribute("href", "/clientes/EX-C-9001");
      expect(
        screen.getByRole("link", { name: second.companyName }),
      ).toHaveAttribute("href", "/clientes/EX-C-9002");
      expect(screen.getByText("EX-C-9001")).toHaveClass("tabular-nums");
      expect(screen.getAllByText("12.345.678/0001-90")).toHaveLength(2);
      expect(screen.getAllByText(/Recife.*PE/)).toHaveLength(2);
      expect(screen.getByText("Ativo")).toBeVisible();
      expect(screen.getByText("Bloqueado")).toBeVisible();
      expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
      if (role === "SELLER") {
        expect(screen.queryByText("Marina Teixeira")).not.toBeInTheDocument();
      } else {
        expect(screen.getByText("Marina Teixeira")).toBeVisible();
      }
      expect(requests).toEqual([
        { url: `${url}?search=pitanga`, authorization: "Bearer test-token" },
      ]);
      expect(window.location.search).toBe("");
    },
  );

  it("waits 300 ms, trims input, enforces two characters and does not submit on Enter", async () => {
    vi.useFakeTimers();
    const requests = serve();
    renderPage();
    const input = screen.getByPlaceholderText(placeholder);
    expect(input).toHaveAttribute("maxlength", "100");
    fireEvent.change(input, { target: { value: " a " } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(requests).toHaveLength(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(
      screen.getByText("Digite ao menos 2 caracteres para buscar."),
    ).toBeVisible();
    fireEvent.change(input, { target: { value: " ab " } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    fireEvent.change(input, { target: { value: " abc " } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(requests).toHaveLength(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    await act(async () => {
      await vi.waitFor(() => expect(requests).toHaveLength(1));
    });
    expect(requests[0].url).toBe(`${url}?search=abc`);
  });

  it.each([0, 19, 20])("handles %i search results", async (count) => {
    serve({
      customers: Array.from({ length: count }, (_, index) => ({
        ...first,
        code: `C${9000 + index}`,
        companyName: `Empresa exemplo ${index}`,
      })),
    });
    renderPage();
    await userEvent.type(screen.getByPlaceholderText(placeholder), "ab");
    if (count === 0)
      expect(
        await screen.findByText("Nenhum cliente encontrado na sua busca."),
      ).toBeVisible();
    else
      await waitFor(() =>
        expect(screen.getAllByRole("link")).toHaveLength(count),
      );
    expect(
      screen.queryByText("Mostrando os 20 primeiros. Refine a busca.") !== null,
    ).toBe(count === 20);
  });

  it("trims a settled search and clears the result when the input is cleared", async () => {
    const requests = serve({ customers: [{ ...first, status: "INATIVO" }] });
    renderPage();
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText(placeholder);
    await user.type(input, "  ab  ");
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(screen.getByText("Inativo")).toBeVisible();
    expect(requests[0].url).toBe(`${url}?search=ab`);
    await user.clear(input);
    expect(
      screen.queryByText("Digite ao menos 2 caracteres para buscar."),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(requests).toHaveLength(1);
  });

  it("shows a retryable error and replaces it after a successful retry", async () => {
    let requests = 0;
    server.use(
      http.get(url, () => {
        requests += 1;
        return requests <= 2
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json({ customers: [first] });
      }),
    );
    renderPage();
    await userEvent.type(screen.getByPlaceholderText(placeholder), "pitanga");
    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeVisible();
    expect(screen.queryByText(first.companyName)).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(requests).toBe(3);
  });

  it("labels example data and makes no customer HTTP request", async () => {
    mode.source = "example";
    const requests = serve();
    renderPage("SELLER");
    expect(screen.getByRole("note")).toHaveTextContent(notice);
    await userEvent.type(screen.getByPlaceholderText(placeholder), "pitanga");
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(requests).toEqual([]);
  });

  it.each(["SELLER", "MANAGER"] as const)(
    "offers %s sample searches that find sample customers",
    async (role) => {
      mode.source = "example";
      renderPage(role);
      const user = userEvent.setup();
      const shortcuts = within(
        screen.getByRole("group", { name: "Experimente:" }),
      ).getAllByRole("button");
      expect(shortcuts.length).toBeGreaterThan(1);
      for (const shortcut of shortcuts) {
        await user.click(shortcut);
        const term = shortcut.textContent ?? "";
        expect(screen.getByPlaceholderText(placeholder)).toHaveValue(term);
        const links = await screen.findAllByRole("link", {
          name: new RegExp(term, "i"),
        });
        expect(links[0]).toBeVisible();
        // Kept in the history entry, as if it had been typed.
        expect(screen.getByTestId("router-state")).toHaveTextContent(term);
        expect(screen.getByTestId("router-location")).toHaveTextContent(
          /^\/clientes$/,
        );
      }
    },
  );

  it("suggests no search with real customers", () => {
    renderPage();
    expect(screen.queryByText("Experimente:")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows loading while the first search is pending", async () => {
    let release: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(url, async () => {
        await pending;
        return HttpResponse.json({ customers: [first] });
      }),
    );
    try {
      renderPage();
      await userEvent.type(screen.getByPlaceholderText(placeholder), "pitanga");
      expect(await screen.findByText("Carregando…")).toBeVisible();
      release();
      expect(
        await screen.findByRole("link", { name: first.companyName }),
      ).toBeVisible();
    } finally {
      release();
    }
  });

  it.each([
    ["missing CNPJ", { customers: [{ ...first, cnpj: undefined }] }],
    [
      "missing overdue flag",
      { customers: [first, { ...second, hasOverdue: undefined }] },
    ],
    [
      "non-boolean overdue flag",
      { customers: [first, { ...second, hasOverdue: 1 }] },
    ],
    ["unknown status", { customers: [{ ...first, status: "ATIVADO" }] }],
    [
      "non-array results",
      { customers: { privateValue: "invalid-search-body" } },
    ],
  ])(
    "rejects a search with %s without partial results or logging",
    async (_label, body) => {
      const logging = ["log", "info", "warn", "error", "debug"] as const;
      const spies = logging.map((method) => vi.spyOn(console, method));
      const requests = serve(body);
      try {
        renderPage();
        await userEvent.type(
          screen.getByPlaceholderText(placeholder),
          "pitanga",
        );
        expect(
          await screen.findByText("Não foi possível carregar os dados."),
        ).toBeVisible();
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
        expect(document.body).not.toHaveTextContent("invalid-search-body");
        expect(screen.queryByText(first.companyName)).not.toBeInTheDocument();
        expect(requests).toHaveLength(1);
        for (const spy of spies) expect(spy).not.toHaveBeenCalled();
      } finally {
        spies.forEach((spy) => spy.mockRestore());
      }
    },
  );

  it("hides old results when a different search fails and retries the current term", async () => {
    const terms: string[] = [];
    let failing = true;
    server.use(
      http.get(url, ({ request }) => {
        const term = new URL(request.url).searchParams.get("search") ?? "";
        terms.push(term);
        if (term === "cabos" && failing)
          return HttpResponse.json({}, { status: 500 });
        return HttpResponse.json({
          customers: [term === "pitanga" ? first : second],
        });
      }),
    );
    renderPage();
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText(placeholder);
    await user.type(input, "pitanga");
    await screen.findByRole("link", { name: first.companyName });
    await user.clear(input);
    await user.type(input, "cabos");
    expect(
      screen.queryByRole("link", { name: first.companyName }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeVisible();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    failing = false;
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(
      await screen.findByRole("link", { name: second.companyName }),
    ).toBeVisible();
    expect(terms).toEqual(["pitanga", "cabos", "cabos", "cabos"]);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("keeps the search in the history entry, never in the address or browser storage", async () => {
    serve({ customers: [first] });
    renderPage();
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText(placeholder);
    await user.type(input, "pitanga");

    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(screen.getByTestId("router-location")).toHaveTextContent(
      /^\/clientes$/,
    );
    expect(screen.getByTestId("router-location")).not.toHaveTextContent(
      "pitanga",
    );
    expect(screen.getByTestId("router-state")).toHaveTextContent(
      JSON.stringify({
        customerSearch: "pitanga",
        userId,
        typedInField: true,
      }),
    );
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    await user.clear(input);
    expect(screen.getByTestId("router-location")).toHaveTextContent(
      /^\/clientes$/,
    );
    expect(screen.getByTestId("router-state")).toHaveTextContent("null");
  });

  it("ignores a search written in the address", async () => {
    const requests = serve({ customers: [first] });
    renderPage("SELLER", "/clientes?busca=pitanga");
    expect(screen.getByPlaceholderText(placeholder)).toHaveValue("");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    expect(requests).toEqual([]);
  });

  it("fills the field from the history entry and searches it", async () => {
    const requests = serve({ customers: [first] });
    renderPage("SELLER", {
      pathname: "/clientes",
      state: { customerSearch: "pitanga", userId },
    });

    expect(screen.getByPlaceholderText(placeholder)).toHaveValue("pitanga");
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(requests.map((request) => request.url)).toEqual([
      `${url}?search=pitanga`,
    ]);
  });

  it("limits a search taken from the history entry to 100 characters", async () => {
    const requests = serve({ customers: [] });
    renderPage("SELLER", {
      pathname: "/clientes",
      state: { customerSearch: "a".repeat(130), userId },
    });
    expect(screen.getByPlaceholderText(placeholder)).toHaveValue(
      "a".repeat(100),
    );
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].url).toBe(`${url}?search=${"a".repeat(100)}`);
  });

  it.each([
    { customerSearch: 42, userId },
    { customerSearch: "pitanga" },
    { customerSearch: "pitanga", userId: otherUserId },
    { customerSearch: "pitanga", userId: "" },
    "pitanga",
    null,
  ])("starts empty when the history entry holds %j", (state) => {
    renderPage("SELLER", { pathname: "/clientes", state });
    expect(screen.getByPlaceholderText(placeholder)).toHaveValue("");
  });

  it("shows the short-search hint under the field only after a pause on one character", async () => {
    vi.useFakeTimers();
    renderPage();
    const input = screen.getByPlaceholderText(placeholder);
    const hint = "Digite ao menos 2 caracteres para buscar.";

    fireEvent.change(input, { target: { value: "a" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(599);
    });
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-describedby");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByText(hint)).toBeVisible();
    expect(input).toHaveAccessibleDescription(hint);

    fireEvent.change(input, { target: { value: "ab" } });
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: "" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
  });

  it("links each result with the list search and position so the record can return to it", async () => {
    serve({ customers: [first] });
    renderPage();
    await userEvent.type(screen.getByPlaceholderText(placeholder), "pitanga");
    const link = await screen.findByRole("link", { name: first.companyName });
    scrollPageTo(640);
    await userEvent.click(link);
    await waitFor(() =>
      expect(screen.getByTestId("router-location")).toHaveTextContent(
        /^\/clientes\/EX-C-9001$/,
      ),
    );
    expect(screen.getByTestId("router-state")).toHaveTextContent(
      JSON.stringify({
        customerSearch: "pitanga",
        userId,
        scrollY: 640,
        openedCode: "EX-C-9001",
      }),
    );
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("leaves a click that opens a new tab to the browser", async () => {
    serve({ customers: [first] });
    renderPage();
    await userEvent.type(screen.getByPlaceholderText(placeholder), "pitanga");
    const link = await screen.findByRole("link", { name: first.companyName });
    fireEvent.click(link, { ctrlKey: true });
    expect(screen.getByTestId("router-location")).toHaveTextContent(
      /^\/clientes$/,
    );
    expect(screen.getByTestId("router-state")).toHaveTextContent(
      JSON.stringify({
        customerSearch: "pitanga",
        userId,
        typedInField: true,
      }),
    );
  });

  it("restores the scroll position and focuses the opened customer only after the results render", async () => {
    let answer: () => void = () => undefined;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.get(url, async () => {
        await answered;
        return HttpResponse.json({ customers: [second, first] });
      }),
    );
    const scrollTo = vi.spyOn(window, "scrollTo");
    renderPage("SELLER", {
      pathname: "/clientes",
      state: {
        customerSearch: "pitanga",
        userId,
        scrollY: 640,
        openedCode: first.code,
      },
    });
    expect(await screen.findByText("Carregando…")).toBeVisible();
    expect(scrollTo).not.toHaveBeenCalled();

    answer();
    const link = await screen.findByRole("link", { name: first.companyName });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 640, left: 0 });
    expect(link).toHaveFocus();

    // Typing afterwards never jumps back to the old position.
    await userEvent.type(screen.getByPlaceholderText(placeholder), "s");
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("scrolls to the opened customer when the history entry has no position", async () => {
    serve({ customers: [second, first] });
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    const scrollTo = vi.spyOn(window, "scrollTo");
    renderPage("SELLER", {
      pathname: "/clientes",
      state: { customerSearch: "pitanga", userId, openedCode: first.code },
    });
    const link = await screen.findByRole("link", { name: first.companyName });
    expect(link).toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(link);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center" });
  });

  it.each([
    ["under the header", 30, true],
    ["right below the header", 72, false],
  ] as const)(
    "handles an opened customer restored %s",
    async (_place, top, scrolls) => {
      serve({ customers: [second, first] });
      document.documentElement.style.setProperty("scroll-padding-top", "72px");
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, top, 200, 24),
      );
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      try {
        renderPage("SELLER", {
          pathname: "/clientes",
          state: {
            customerSearch: "pitanga",
            userId,
            scrollY: 640,
            openedCode: first.code,
          },
        });
        expect(
          await screen.findByRole("link", { name: first.companyName }),
        ).toHaveFocus();
        expect(scrollIntoView).toHaveBeenCalledTimes(scrolls ? 1 : 0);
      } finally {
        document.documentElement.style.removeProperty("scroll-padding-top");
      }
    },
  );

  it("ignores the search and position another user left in the history entry", async () => {
    const requests = serve({ customers: [first] });
    const scrollTo = vi.spyOn(window, "scrollTo");
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    renderPage("SELLER", {
      pathname: "/clientes",
      state: {
        customerSearch: "pitanga",
        userId: otherUserId,
        scrollY: 640,
        openedCode: first.code,
      },
    });
    expect(screen.getByPlaceholderText(placeholder)).toHaveValue("");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    expect(requests).toEqual([]);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(screen.queryByText(first.companyName)).not.toBeInTheDocument();
  });

  it.each([
    { scrollY: -5, openedCode: 7 },
    { scrollY: "640", openedCode: "" },
    { scrollY: Number.NaN, openedCode: "x".repeat(101) },
  ])("ignores an invalid list position %j", async (position) => {
    serve({ customers: [first] });
    const scrollTo = vi.spyOn(window, "scrollTo");
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    renderPage("SELLER", {
      pathname: "/clientes",
      state: { customerSearch: "pitanga", userId, ...position },
    });
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).not.toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("never replaces an API failure with matching example data", async () => {
    const requests: string[] = [];
    server.use(
      http.get(url, ({ request }) => {
        requests.push(request.url);
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    renderPage();
    await userEvent.type(screen.getByPlaceholderText(placeholder), "pitanga");

    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeVisible();
    expect(screen.queryByText("Obras Pitanga Ltda")).not.toBeInTheDocument();
    expect(requests).toEqual([
      `${url}?search=pitanga`,
      `${url}?search=pitanga`,
    ]);
  });

  it("reuses a fresh result when the same search is entered again", async () => {
    const requests = serve({ customers: [first] });
    renderPage();
    const input = screen.getByPlaceholderText(placeholder);
    const user = userEvent.setup();

    await user.type(input, "pitanga");
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    await user.clear(input);
    await user.type(input, "pitanga");
    expect(
      await screen.findByRole("link", { name: first.companyName }),
    ).toBeVisible();
    expect(requests).toHaveLength(1);
  });

  it("limits pasted search text to 100 characters before requesting", async () => {
    const requests = serve({ customers: [] });
    renderPage();
    const input = screen.getByPlaceholderText(placeholder);
    const user = userEvent.setup();

    await user.click(input);
    await user.paste("x".repeat(120));
    expect(input).toHaveValue("x".repeat(100));
    await screen.findByText("Nenhum cliente encontrado na sua busca.");
    expect(requests).toHaveLength(1);
    expect(new URL(requests[0].url).searchParams.get("search")).toHaveLength(
      100,
    );
  });

  function serveByTerm(
    answer: (term: string, attempt: number) => Response | Promise<Response>,
  ) {
    const terms: string[] = [];
    server.use(
      http.get(url, ({ request }) => {
        const term = new URL(request.url).searchParams.get("search") ?? "";
        terms.push(term);
        return answer(term, terms.filter((sent) => sent === term).length);
      }),
    );
    return terms;
  }

  function deferred() {
    let release: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    return { pending, release };
  }

  const busyRegion = (element: HTMLElement) => element.closest("[aria-busy]");

  it("keeps the last results, marked as updating, until the next answer", async () => {
    const next = deferred();
    const terms = serveByTerm(async (term) => {
      if (term === "pitanga") return HttpResponse.json({ customers: [first] });
      await next.pending;
      return HttpResponse.json({ customers: [second] });
    });
    try {
      renderPage();
      const user = userEvent.setup();
      const input = screen.getByPlaceholderText(placeholder);
      await user.type(input, "pitanga");
      expect(screen.getByText("Carregando…")).toBeVisible();
      expect(screen.queryByText("Atualizando…")).not.toBeInTheDocument();
      const old = await screen.findByRole("link", { name: first.companyName });
      expect(busyRegion(old)).toHaveAttribute("aria-busy", "false");

      await user.type(input, "s");
      // Still inside the 300 ms delay: nothing new was requested.
      expect(terms).toEqual(["pitanga"]);
      expect(old).toBeVisible();
      expect(busyRegion(old)).toHaveAttribute("aria-busy", "true");
      expect(screen.getByText("Atualizando…")).toHaveAttribute(
        "role",
        "status",
      );
      expect(screen.queryByText("Carregando…")).not.toBeInTheDocument();

      await waitFor(() => expect(terms).toEqual(["pitanga", "pitangas"]));
      expect(
        screen.getByRole("link", { name: first.companyName }),
      ).toBeVisible();
      expect(screen.getByText("Atualizando…")).toHaveAttribute(
        "role",
        "status",
      );

      next.release();
      const fresh = await screen.findByRole("link", {
        name: second.companyName,
      });
      expect(
        screen.queryByRole("link", { name: first.companyName }),
      ).not.toBeInTheDocument();
      expect(busyRegion(fresh)).toHaveAttribute("aria-busy", "false");
      expect(screen.queryByText("Atualizando…")).not.toBeInTheDocument();
      expect(terms).toEqual(["pitanga", "pitangas"]);
    } finally {
      next.release();
    }
  });

  it("keeps the 20-result notice with the results that are on screen", async () => {
    const next = deferred();
    serveByTerm(async (term) => {
      if (term === "ab")
        return HttpResponse.json({
          customers: Array.from({ length: 20 }, (_, index) => ({
            ...first,
            code: "C" + (9000 + index),
            companyName: "Empresa exemplo " + index,
          })),
        });
      await next.pending;
      return HttpResponse.json({ customers: [second] });
    });
    const capNotice = "Mostrando os 20 primeiros. Refine a busca.";
    try {
      renderPage();
      const user = userEvent.setup();
      const input = screen.getByPlaceholderText(placeholder);
      await user.type(input, "ab");
      expect(await screen.findByText(capNotice)).toBeVisible();
      await user.type(input, "c");
      expect(screen.getByText(capNotice)).toBeVisible();
      next.release();
      expect(
        await screen.findByRole("link", { name: second.companyName }),
      ).toBeVisible();
      expect(screen.queryByText(capNotice)).not.toBeInTheDocument();
    } finally {
      next.release();
    }
  });

  it("drops the earlier results when the refined search fails, also while retrying", async () => {
    const retry = deferred();
    serveByTerm(async (term, attempt) => {
      if (term === "pitanga") return HttpResponse.json({ customers: [first] });
      // The first load and its one automatic retry fail.
      if (term === "pitangas" && attempt <= 2)
        return HttpResponse.json({}, { status: 500 });
      await retry.pending;
      return HttpResponse.json({ customers: [second] });
    });
    try {
      renderPage();
      const user = userEvent.setup();
      const input = screen.getByPlaceholderText(placeholder);
      await user.type(input, "pitanga");
      await screen.findByRole("link", { name: first.companyName });
      await user.type(input, "s");
      expect(
        await screen.findByText("Não foi possível carregar os dados."),
      ).toBeVisible();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(screen.queryByText("Atualizando…")).not.toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: "Tentar novamente" }),
      );
      expect(await screen.findByText("Carregando…")).toBeVisible();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();

      await user.type(input, "x");
      expect(screen.getByText("Carregando…")).toBeVisible();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(screen.queryByText("Atualizando…")).not.toBeInTheDocument();
    } finally {
      retry.release();
    }
  });

  it("never shows the late answer of an abandoned refinement", async () => {
    const abandoned = deferred();
    let lateAnswered = false;
    const terms = serveByTerm(async (term) => {
      if (term === "pitanga") return HttpResponse.json({ customers: [first] });
      if (term === "pitangas") {
        await abandoned.pending;
        lateAnswered = true;
        return HttpResponse.json({
          customers: [{ ...second, companyName: "Resposta antiga" }],
        });
      }
      return HttpResponse.json({ customers: [second] });
    });
    try {
      const { queryClient } = renderPage();
      const user = userEvent.setup();
      const input = screen.getByPlaceholderText(placeholder);
      await user.type(input, "pitanga");
      await screen.findByRole("link", { name: first.companyName });
      await user.type(input, "s");
      await waitFor(() => expect(terms).toEqual(["pitanga", "pitangas"]));
      await user.type(input, "x");
      expect(
        screen.getByRole("link", { name: first.companyName }),
      ).toBeVisible();
      expect(
        await screen.findByRole("link", { name: second.companyName }),
      ).toBeVisible();
      abandoned.release();
      // The late answer has arrived and the client has dealt with it.
      await waitFor(() => expect(lateAnswered).toBe(true));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(screen.queryByText("Resposta antiga")).not.toBeInTheDocument();
      expect(terms).toEqual(["pitanga", "pitangas", "pitangasx"]);
    } finally {
      abandoned.release();
    }
  });

  it("does not show a late response for an abandoned search", async () => {
    const user = userEvent.setup();
    let releaseOld: () => void = () => undefined;
    const oldResponse = new Promise<void>((resolve) => {
      releaseOld = resolve;
    });
    const requested: string[] = [];
    server.use(
      http.get(url, async ({ request }) => {
        const search = new URL(request.url).searchParams.get("search") ?? "";
        requested.push(search);
        if (search === "ab") {
          await oldResponse;
          return HttpResponse.json({
            customers: [
              { ...first, code: "EX-C-9003", companyName: "Resposta antiga" },
            ],
          });
        }
        return HttpResponse.json({
          customers: [
            { ...first, code: "EX-C-9004", companyName: "Resposta atual" },
          ],
        });
      }),
    );

    try {
      renderPage();
      const input = screen.getByPlaceholderText(placeholder);
      await user.type(input, "ab");
      await waitFor(() => expect(requested).toEqual(["ab"]));
      await user.type(input, "c");

      expect(
        await screen.findByRole("link", { name: "Resposta atual" }),
      ).toBeVisible();
      releaseOld();
      await waitFor(() => {
        expect(
          screen.queryByRole("link", { name: "Resposta antiga" }),
        ).not.toBeInTheDocument();
      });
      expect(requested).toEqual(["ab", "abc"]);
    } finally {
      releaseOld();
    }
  });
});
