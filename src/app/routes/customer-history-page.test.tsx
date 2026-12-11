import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { customerRecordFixture } from "@/features/customer-lookup/__tests__/customer-fixtures";
import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { CustomerHistoryPage } from "./customer-history-page";

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      VITE_CUSTOMER_LOOKUP_SOURCE: "api",
      VITE_CHURN_RISK_SOURCE: "api",
    },
  };
});

const origin = "http://localhost:3001";

// asOf is 2026-11-29: 501 is overdue, 502 was paid late, 503 is still open.
const titles = [
  {
    number: 501,
    amountCents: 125_000,
    issuedOn: "2026-10-01",
    dueOn: "2026-11-01",
    paidOn: null,
  },
  {
    number: 502,
    amountCents: 80_000,
    issuedOn: "2026-09-01",
    dueOn: "2026-09-30",
    paidOn: "2026-10-10",
  },
  {
    number: 503,
    amountCents: 40_000,
    issuedOn: "2026-11-20",
    dueOn: "2026-12-20",
    paidOn: null,
  },
];

const fullRecord = () => ({
  ...customerRecordFixture(),
  code: "A",
  companyName: "Comercial Surubim",
  seller: "Nilo Serafim",
  titles,
});

// The ficha gives a former seller no overdue total, credit or order block.
const formerRecord = () => ({
  ...fullRecord(),
  access: "FORMER_SELLER",
  creditLimitCents: null,
  openCents: null,
  overdueCents: null,
  availableCents: null,
  overdueReceivables: null,
  newOrder: null,
});

async function openHistory(record: object) {
  server.use(
    http.get(`${origin}/api/v1/customers/:code`, () =>
      HttpResponse.json(record),
    ),
    http.get(`${origin}/api/v1/churn-risk`, () =>
      HttpResponse.json({
        asOf: "2026-11-29",
        source: "days_rule",
        scoredOn: "2026-11-29",
        counts: { high: 0, medium: 0 },
        customers: [],
      }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const client = createApiClient({ baseUrl: origin });
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider
        value={{ protectedClient: client, publicClient: client }}
      >
        <MemoryRouter initialEntries={["/clientes/A/historico"]}>
          <Routes>
            <Route
              path="/clientes/:code/historico"
              element={<CustomerHistoryPage role="SELLER" userId="user" />}
            />
          </Routes>
        </MemoryRouter>
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { level: 1, name: "Comercial Surubim" });
}

async function sellerMessage() {
  await userEvent.click(screen.getByRole("button", { name: "Falar com Nilo" }));
  return (screen.getByRole("textbox") as HTMLTextAreaElement).value;
}

describe("customer history by access", () => {
  it("shows the full record's overdue total, late payments and overdue badge", async () => {
    await openHistory(fullRecord());

    expect(screen.getByText("Em atraso")).toBeVisible();
    expect(screen.getByText(/R\$\s1\.250,00 vencidos/)).toBeVisible();
    expect(screen.getByText(/boletos com atraso em seis meses/)).toBeVisible();
    expect(await sellerMessage()).toMatch(/boleto vencido/);
  });

  it("W1 shows a former seller only what the ficha shows: no overdue total, badge or late payments", async () => {
    await openHistory(formerRecord());

    // The titles stay, as on the ficha.
    expect(screen.getByText("Títulos em aberto")).toBeVisible();
    expect(screen.queryByText("Em atraso")).not.toBeInTheDocument();
    expect(screen.queryByText(/vencidos;/)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/com atraso em seis meses/),
    ).not.toBeInTheDocument();
    expect(await sellerMessage()).not.toMatch(/vencid/);
  });
});
