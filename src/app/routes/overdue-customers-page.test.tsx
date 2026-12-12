import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, delay } from "msw";
import type { JsonBodyType } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { OverdueCustomersPage } from "./overdue-customers-page";

const mode = vi.hoisted(() => ({ source: "api" as "api" | "example" }));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_SALES_DASHBOARD_SOURCE() {
        return mode.source;
      },
    },
  };
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  mode.source = "api";
});

const apiOrigin = "http://localhost:3001";
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;
const notice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

type Receivable = {
  number: number;
  amountCents: number;
  dueOn: string;
  daysOverdue: number;
};

function customer(
  code: string,
  companyName: string,
  receivables: Receivable[],
) {
  return {
    customerCode: code,
    companyName,
    seller: "Seller A",
    state: "PE",
    overdueCents: receivables.reduce((sum, r) => sum + r.amountCents, 0),
    maxDaysOverdue: Math.max(...receivables.map((r) => r.daysOverdue)),
    receivables,
  };
}

// The API order: longest delay first, then the largest amount.
const ownList = {
  asOf: "2026-11-29",
  customers: [
    customer("C-7", "Delta Lighting Ltd", [
      { number: 5, amountCents: 75_000, dueOn: "2026-10-20", daysOverdue: 40 },
      { number: 9, amountCents: 25_000, dueOn: "2026-11-19", daysOverdue: 10 },
    ]),
    customer("C-8", "Echo Cables Ltd", [
      { number: 6, amountCents: 512_345, dueOn: "2026-11-26", daysOverdue: 3 },
    ]),
    customer("C-2", "Alfa Elétrica ME", [
      { number: 7, amountCents: 10_000, dueOn: "2026-11-28", daysOverdue: 1 },
    ]),
  ],
};

/** `count` customers, `Cliente 01` the most overdue. */
function longList(count: number) {
  return {
    asOf: "2026-11-29",
    customers: Array.from({ length: count }, (_, index) => {
      const n = String(index + 1).padStart(2, "0");
      return customer(`K-${n}`, `Cliente ${n} Comércio`, [
        {
          number: index + 1,
          amountCents: 10_000 * (index + 1),
          dueOn: "2026-11-01",
          daysOverdue: 60 - index,
        },
      ]);
    }),
  };
}

function renderPage() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <PortalClientsContext.Provider
        value={{
          publicClient: createApiClient({ baseUrl: apiOrigin }),
          protectedClient: createApiClient({
            baseUrl: apiOrigin,
            getAuthHeaders: () => ({ Authorization: "Bearer seller-token" }),
          }),
        }}
      >
        <MemoryRouter initialEntries={["/clientes-em-atraso"]}>
          <OverdueCustomersPage />
        </MemoryRouter>
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
}

function serve(body: JsonBodyType) {
  server.use(http.get(overdueUrl, () => HttpResponse.json(body)));
}

async function findRows() {
  const table = await screen.findByRole("table", {
    name: "Clientes em atraso",
  });
  return within(table).getAllByRole("row").slice(1);
}

function names(rows: HTMLElement[]) {
  return rows.map((row) => within(row).getByRole("link").textContent);
}

function figure(label: string) {
  return within(
    screen
      .getByRole("list", { name: "Resumo dos clientes em atraso" })
      .querySelector(`[aria-label="${label}"]`) as HTMLElement,
  );
}

describe("OverdueCustomersPage", () => {
  it("sums up the portfolio and lists the most critical customer first", async () => {
    const authorizations: (string | null)[] = [];
    server.use(
      http.get(overdueUrl, ({ request }) => {
        authorizations.push(request.headers.get("Authorization"));
        return HttpResponse.json(ownList);
      }),
    );
    renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Clientes em atraso" }),
    ).toBeInTheDocument();
    const rows = await findRows();
    expect(screen.getByText("Cobrança · situação em 29/11")).toBeVisible();

    expect(figure("Total vencido").getByText(/^R\$\s6\.223,45$/)).toBeVisible();
    expect(figure("Total vencido").getByText("em 4 títulos")).toBeVisible();
    expect(figure("Clientes em atraso").getByText("3")).toBeVisible();
    expect(figure("Maior atraso").getByText("40 dias")).toBeVisible();
    expect(
      figure("Maior atraso").getByText("Delta Lighting Ltd"),
    ).toBeVisible();

    expect(names(rows)).toEqual([
      "Delta Lighting Ltd",
      "Echo Cables Ltd",
      "Alfa Elétrica ME",
    ]);
    const first = within(rows[0]);
    expect(first.getByText("C-7")).toBeVisible();
    expect(first.getByText("desde 20/10/2026")).toBeVisible();
    expect(first.getByText(/^R\$\s1\.000,00$/)).toBeVisible();
    expect(first.getByText("2 títulos")).toBeVisible();
    expect(within(rows[2]).getByText("1 dia")).toBeVisible();
    expect(within(rows[2]).getByText("1 título")).toBeVisible();
    expect(screen.getByText(/^3 clientes/)).toHaveTextContent(
      "3 clientes · atraso mais antigo primeiro",
    );

    // A delay past 30 days marks the row; the chip still says how long.
    expect(rows[0]).toHaveAttribute("data-attention", "true");
    expect(rows[1]).not.toHaveAttribute("data-attention");

    expect(screen.queryByText("Seller A")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "Vendedor" }),
    ).not.toBeInTheDocument();
    // Three customers need no search, and the list no pages.
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", {
        name: "Páginas dos clientes em atraso",
      }),
    ).not.toBeInTheDocument();
    expect(authorizations).toEqual(["Bearer seller-token"]);
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it("links each customer to their record", async () => {
    serve({
      ...ownList,
      customers: [
        customer("C/9 X", "Fox Wires Ltd", ownList.customers[0]!.receivables),
      ],
    });
    renderPage();

    const [row] = await findRows();
    expect(
      within(row!).getByRole("link", { name: "Ver ficha de Fox Wires Ltd" }),
    ).toHaveAttribute("href", "/clientes/C%2F9%20X/historico");
    // One customer: nothing to sort.
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(
      screen.getByText("1 cliente · atraso mais antigo primeiro"),
    ).toBeVisible();
  });

  it("sorts by amount and by name", async () => {
    serve(ownList);
    renderPage();
    await findRows();

    const sort = screen.getByRole("combobox", { name: "Ordenar por" });
    expect(sort).toHaveValue("days");
    await userEvent.selectOptions(sort, "Maior valor vencido");
    expect(names(await findRows())).toEqual([
      "Echo Cables Ltd",
      "Delta Lighting Ltd",
      "Alfa Elétrica ME",
    ]);
    await userEvent.selectOptions(sort, "Nome do cliente");
    expect(names(await findRows())).toEqual([
      "Alfa Elétrica ME",
      "Delta Lighting Ltd",
      "Echo Cables Ltd",
    ]);
    expect(screen.getByText("3 clientes")).toBeVisible();
  });

  it("searches a longer list by name, without accents, or by code", async () => {
    const list = longList(7);
    list.customers[6] = customer("Z-99", "Iluminação Pitanga", [
      { number: 99, amountCents: 1_000, dueOn: "2026-11-20", daysOverdue: 9 },
    ]);
    serve(list);
    renderPage();
    await findRows();

    const search = screen.getByRole("searchbox", { name: "Buscar cliente" });
    await userEvent.type(search, "iluminacao");
    expect(names(await findRows())).toEqual(["Iluminação Pitanga"]);
    expect(screen.getByText("1 de 7 clientes")).toBeVisible();

    await userEvent.clear(search);
    await userEvent.type(search, "k-03");
    expect(names(await findRows())).toEqual(["Cliente 03 Comércio"]);

    await userEvent.clear(search);
    await userEvent.type(search, "nada disso");
    expect(
      screen.getByText(
        "Nenhum cliente em atraso encontrado para “nada disso”.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    // The summary keeps the whole portfolio.
    expect(figure("Clientes em atraso").getByText("7")).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(search).toHaveValue("");
    expect(await findRows()).toHaveLength(7);
  });

  it("pages a long list ten customers at a time from one request", async () => {
    const requests: string[] = [];
    server.use(
      http.get(overdueUrl, ({ request }) => {
        requests.push(request.url);
        return HttpResponse.json(longList(23));
      }),
    );
    renderPage();

    let rows = await findRows();
    expect(rows).toHaveLength(10);
    expect(names(rows)[0]).toBe("Cliente 01 Comércio");
    const pages = within(
      screen.getByRole("navigation", {
        name: "Páginas dos clientes em atraso",
      }),
    );
    expect(pages.getByText("Página 1 de 3")).toBeVisible();
    expect(pages.getByRole("button", { name: "Anterior" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    await userEvent.click(pages.getByRole("button", { name: "Próxima" }));
    rows = await findRows();
    expect(names(rows)[0]).toBe("Cliente 11 Comércio");
    await userEvent.click(pages.getByRole("button", { name: "Próxima" }));
    rows = await findRows();
    expect(names(rows)).toEqual([
      "Cliente 21 Comércio",
      "Cliente 22 Comércio",
      "Cliente 23 Comércio",
    ]);
    expect(pages.getByText("Página 3 de 3")).toBeVisible();
    expect(pages.getByRole("button", { name: "Próxima" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    // A new search or sort starts again at the first page.
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Ordenar por" }),
      "Maior valor vencido",
    );
    expect(names(await findRows())[0]).toBe("Cliente 23 Comércio");
    expect(pages.getByText("Página 1 de 3")).toBeVisible();
    expect(requests).toEqual([overdueUrl]);
  });

  it("shows loading until the list arrives", async () => {
    server.use(
      http.get(overdueUrl, async () => {
        await delay(50);
        return HttpResponse.json(ownList);
      }),
    );
    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Carregando…");
    expect(
      screen.queryByRole("list", { name: "Resumo dos clientes em atraso" }),
    ).not.toBeInTheDocument();
    expect(await findRows()).toHaveLength(3);
    expect(screen.queryByText("Carregando…")).not.toBeInTheDocument();
  });

  it("dates the heading with today in Recife while the list fails", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T02:30:00Z"));
    server.use(
      http.get(overdueUrl, () => HttpResponse.json({}, { status: 503 })),
    );
    renderPage();

    expect(
      await screen.findByText(
        "Não foi possível carregar os clientes em atraso.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Cobrança · situação em 07/12")).toBeVisible();
  });

  it("shows an error with retry instead of figures", async () => {
    server.use(
      http.get(overdueUrl, () => HttpResponse.json({}, { status: 503 })),
    );
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar os clientes em atraso.",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("list", { name: "Resumo dos clientes em atraso" }),
    ).not.toBeInTheDocument();

    serve(ownList);
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    );
    expect(await findRows()).toHaveLength(3);
  });

  it("says when the seller has no overdue customer", async () => {
    serve({ asOf: "2026-11-29", customers: [] });
    renderPage();

    expect(
      await screen.findByText("Nenhum cliente em atraso."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Nenhum título vencido na sua carteira nesta data."),
    ).toBeVisible();
    expect(screen.getByText("Cobrança · situação em 29/11")).toBeVisible();
    expect(
      screen.queryByRole("list", { name: "Resumo dos clientes em atraso" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("keeps the customers out of browser storage", async () => {
    const writes = vi.spyOn(Storage.prototype, "setItem");
    serve(longList(12));
    renderPage();
    await findRows();
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar cliente" }),
      "01",
    );
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Ordenar por" }),
      "Nome do cliente",
    );
    expect(writes).not.toHaveBeenCalled();
  });

  it("labels sample figures and sends no request", async () => {
    mode.source = "example";
    const requests: string[] = [];
    const record = ({ request }: { request: Request }) => {
      requests.push(request.url);
    };
    server.events.on("request:start", record);
    try {
      renderPage();

      const rows = await findRows();
      expect(screen.getByText(notice)).toBeInTheDocument();
      // One fictitious portfolio, as RN-08 gives a real seller (Alam, PR #8).
      expect(names(rows)).toEqual([
        "Elétrica Exemplo Ltda",
        "Materiais Fictícios ME",
      ]);
      expect(
        screen.queryByText("Construtora Modelo S.A."),
      ).not.toBeInTheDocument();
      expect(figure("Clientes em atraso").getByText("2")).toBeVisible();
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", record);
    }
  });
});
