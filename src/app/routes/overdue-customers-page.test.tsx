import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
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
  mode.source = "api";
});

const apiOrigin = "http://localhost:3001";
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;
const notice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

const ownList = {
  asOf: "2026-11-29",
  customers: [
    {
      customerCode: "C-7",
      companyName: "Delta Lighting Ltd",
      seller: "Seller A",
      state: "PE",
      overdueCents: 75_000,
      maxDaysOverdue: 20,
      receivables: [
        {
          number: 5,
          amountCents: 75_000,
          dueOn: "2026-11-09",
          daysOverdue: 20,
        },
      ],
    },
    {
      customerCode: "C-8",
      companyName: "Echo Cables Ltd",
      seller: "Seller A",
      state: "AL",
      overdueCents: 12_345,
      maxDaysOverdue: 3,
      receivables: [
        { number: 6, amountCents: 12_345, dueOn: "2026-11-26", daysOverdue: 3 },
      ],
    },
  ],
};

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
        <OverdueCustomersPage />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
}

describe("OverdueCustomersPage", () => {
  it("shows the seller's own overdue customers without seller controls", async () => {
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
    const list = await screen.findByRole("list", {
      name: "Clientes em atraso",
    });
    expect(screen.getByText("Cobrança · situação em 29/11")).toBeVisible();
    expect(
      screen.getByText(
        "2 clientes da sua carteira têm títulos vencidos, somando R$ 873,45. O atraso mais antigo vem primeiro.",
      ),
    ).toBeVisible();
    const entries = within(list).getAllByRole("button");
    expect(entries).toHaveLength(2);
    expect(entries[0]).toHaveAccessibleName("Delta Lighting Ltd");
    expect(entries[0]).toHaveAccessibleDescription(
      /^1 título há 20 dias R\$\s750,00$/,
    );
    expect(entries[1]).toHaveAccessibleName("Echo Cables Ltd");
    expect(entries[1]).toHaveAccessibleDescription(
      /^1 título há 3 dias R\$\s123,45$/,
    );
    expect(entries.map((entry) => entry.getAttribute("aria-expanded"))).toEqual(
      ["false", "false"],
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("Seller A")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(authorizations).toEqual(["Bearer seller-token"]);
    expect(screen.queryByText(notice)).not.toBeInTheDocument();

    await userEvent.click(
      within(list).getByRole("button", { name: "Delta Lighting Ltd" }),
    );
    expect(entries[0]).toHaveAttribute("aria-expanded", "true");
    const titles = screen.getByRole("list", {
      name: "Títulos vencidos de Delta Lighting Ltd",
    });
    expect(
      within(titles)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Título 5 · venceu em 09/11/2026 (há 20 dias)R$ 750,00"]);
    expect(entries[0]).toHaveAttribute(
      "aria-controls",
      titles.parentElement?.id,
    );

    await userEvent.click(entries[0]);
    expect(entries[0]).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("list", {
        name: "Títulos vencidos de Delta Lighting Ltd",
      }),
    ).not.toBeInTheDocument();
  });

  it("opens and closes an entry with the keyboard", async () => {
    server.use(http.get(overdueUrl, () => HttpResponse.json(ownList)));
    renderPage();

    const entry = await screen.findByRole("button", {
      name: "Echo Cables Ltd",
    });
    entry.focus();
    await userEvent.keyboard("{Enter}");
    expect(entry).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("list", { name: "Títulos vencidos de Echo Cables Ltd" }),
    ).toHaveTextContent("Título 6 · venceu em 26/11/2026 (há 3 dias)");
    await userEvent.keyboard(" ");
    expect(entry).toHaveAttribute("aria-expanded", "false");
  });

  it("counts titles and days in the singular and plural, and one customer in the singular", async () => {
    server.use(
      http.get(overdueUrl, () =>
        HttpResponse.json({
          asOf: "2026-11-29",
          customers: [
            {
              ...ownList.customers[0],
              overdueCents: 100_000,
              maxDaysOverdue: 1,
              receivables: [
                {
                  number: 7,
                  amountCents: 40_000,
                  dueOn: "2026-11-28",
                  daysOverdue: 1,
                },
                {
                  number: 8,
                  amountCents: 60_000,
                  dueOn: "2026-11-28",
                  daysOverdue: 1,
                },
              ],
            },
          ],
        }),
      ),
    );
    renderPage();

    const entry = await screen.findByRole("button", {
      name: "Delta Lighting Ltd",
    });
    expect(entry).toHaveAccessibleDescription(
      /^2 títulos há 1 dia R\$\s1\.000,00$/,
    );
    expect(
      screen.getByText(
        "1 cliente da sua carteira tem títulos vencidos, somando R$ 1.000,00. O atraso mais antigo vem primeiro.",
      ),
    ).toBeVisible();
    await userEvent.click(entry);
    expect(
      screen.getByRole("list", {
        name: "Títulos vencidos de Delta Lighting Ltd",
      }),
    ).toHaveTextContent("Título 7 · venceu em 28/11/2026 (há 1 dia)");
  });

  it("dates the heading with today in Recife while the list fails", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T02:30:00Z"));
    server.use(
      http.get(overdueUrl, () => HttpResponse.json({}, { status: 503 })),
    );
    renderPage();

    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeInTheDocument();
    expect(screen.getByText("Cobrança · situação em 07/12")).toBeVisible();
    expect(screen.queryByText(/da sua carteira/)).not.toBeInTheDocument();
  });

  it("says when the seller has no overdue customer", async () => {
    server.use(
      http.get(overdueUrl, () =>
        HttpResponse.json({ asOf: "2026-11-29", customers: [] }),
      ),
    );
    renderPage();

    expect(
      await screen.findByText("Nenhum cliente em atraso."),
    ).toBeInTheDocument();
    expect(screen.getByText("Cobrança · situação em 29/11")).toBeVisible();
    expect(screen.queryByText(/da sua carteira/)).not.toBeInTheDocument();
  });

  it("shows an error with retry instead of figures", async () => {
    server.use(
      http.get(overdueUrl, () => HttpResponse.json({}, { status: 503 })),
    );
    renderPage();

    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("list", { name: "Clientes em atraso" }),
    ).not.toBeInTheDocument();

    server.use(http.get(overdueUrl, () => HttpResponse.json(ownList)));
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );
    expect(
      await screen.findByRole("list", { name: "Clientes em atraso" }),
    ).toBeInTheDocument();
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

      expect(
        await screen.findByText("Elétrica Exemplo Ltda"),
      ).toBeInTheDocument();
      expect(screen.getByText(notice)).toBeInTheDocument();
      // One fictitious portfolio, as RN-08 gives a real seller (Alam, PR #8).
      const entries = within(
        screen.getByRole("list", { name: "Clientes em atraso" }),
      ).getAllByRole("button", { expanded: false });
      expect(entries).toHaveLength(2);
      expect(entries[0]).toHaveAccessibleName("Elétrica Exemplo Ltda");
      expect(entries[1]).toHaveAccessibleName("Materiais Fictícios ME");
      expect(
        screen.queryByText("Construtora Modelo S.A."),
      ).not.toBeInTheDocument();
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", record);
    }
  });
});
