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
    const table = await screen.findByRole("table");
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Cliente", "Valor vencido", "Maior atraso"]);
    expect(
      within(table).getByRole("row", { name: /Delta Lighting Ltd/ }),
    ).toHaveTextContent("R$ 750,00");
    expect(
      within(table).getByRole("row", { name: /Echo Cables Ltd/ }),
    ).toHaveTextContent("3 dias");
    expect(screen.queryByText("Seller A")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByText("Posição em 29/11/2026")).toBeInTheDocument();
    expect(authorizations).toEqual(["Bearer seller-token"]);
    expect(screen.queryByText(notice)).not.toBeInTheDocument();

    await userEvent.click(
      within(table).getByRole("button", { name: "Delta Lighting Ltd" }),
    );
    expect(
      screen.getByRole("list", {
        name: "Títulos vencidos de Delta Lighting Ltd",
      }),
    ).toHaveTextContent("Vencimento 09/11/2026");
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
  });

  it("shows an error with retry instead of figures", async () => {
    server.use(
      http.get(overdueUrl, () => HttpResponse.json({}, { status: 503 })),
    );
    renderPage();

    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    server.use(http.get(overdueUrl, () => HttpResponse.json(ownList)));
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );
    expect(await screen.findByRole("table")).toBeInTheDocument();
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
      expect(
        within(screen.getByRole("table"))
          .getAllByRole("button", { expanded: false })
          .map((button) => button.textContent),
      ).toEqual(["Elétrica Exemplo Ltda", "Materiais Fictícios ME"]);
      expect(
        screen.queryByText("Construtora Modelo S.A."),
      ).not.toBeInTheDocument();
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", record);
    }
  });
});
