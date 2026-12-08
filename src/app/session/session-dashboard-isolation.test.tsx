import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen, openAccount } from "@/shared/testing/portal-shell";

import { DashboardPage } from "../routes/dashboard-page";
import { LoginPage } from "../routes/login-page";
import { PortalClientsContext } from "./portal-clients";
import { SessionBoundary } from "./session-boundary";
import { SessionPage } from "./session-route-pages";

beforeEach(keepPortalMenuOpen);
afterEach(() => localStorage.clear());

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

const apiOrigin = "http://localhost:3001";
const meUrl = `${apiOrigin}/api/v1/auth/me`;
const loginUrl = `${apiOrigin}/api/v1/auth/login`;
const logoutUrl = `${apiOrigin}/api/v1/auth/logout`;
const weeklyUrl = `${apiOrigin}/api/v1/sales-dashboard/weekly-revenue`;
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;

const users = {
  "manager-token": {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    email: "manager@example.test",
    role: "MANAGER",
  },
  "finance-token": {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f72",
    email: "finance@example.test",
    role: "FINANCE",
  },
} as const;
type Token = keyof typeof users;

function weekly(totalCents: number) {
  return {
    week: { start: "2026-11-23", end: "2026-11-29" },
    previousWeek: { start: "2026-11-16", end: "2026-11-22" },
    totalCents,
    previousTotalCents: 1_000_000,
    bySeller: [
      { seller: "Manager Only Seller", totalCents, previousTotalCents: 0 },
    ],
    byState: [{ state: "PE", totalCents, previousTotalCents: 0 }],
  };
}

const figures = {
  "manager-token": {
    weekly: weekly(18_450_000),
    overdue: {
      asOf: "2026-11-29",
      customers: [
        {
          customerCode: "C-9",
          companyName: "Manager Only Customer",
          seller: "Manager Only Seller",
          state: "PE",
          overdueCents: 40_000,
          maxDaysOverdue: 5,
          receivables: [
            {
              number: 1,
              amountCents: 40_000,
              dueOn: "2026-11-24",
              daysOverdue: 5,
            },
          ],
        },
      ],
    },
  },
  "finance-token": {
    weekly: weekly(999_900),
    overdue: { asOf: "2026-11-29", customers: [] },
  },
};

function holdResponse() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { pending, release };
}

function tokenOf(request: Request): Token {
  return (request.headers.get("Authorization") ?? "").replace(
    "Bearer ",
    "",
  ) as Token;
}

function storedValues() {
  return [sessionStorage, localStorage].flatMap((storage) =>
    Array.from({ length: storage.length }, (_, index) => {
      const key = storage.key(index) ?? "";
      return `${key}=${storage.getItem(key) ?? ""}`;
    }),
  );
}

function renderSignedInManager() {
  const queryClient = createQueryClient();
  writeSessionToken("manager-token");
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  };
  const router = createMemoryRouter(
    [
      { path: "/entrar", element: <LoginPage /> },
      {
        path: "/",
        element: <SessionBoundary />,
        children: [
          {
            path: "painel",
            element: (
              <SessionPage
                path="/painel"
                createPage={() => <DashboardPage />}
              />
            ),
          },
        ],
      },
    ],
    { initialEntries: ["/painel"] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  mode.source = "api";
});

describe("sales dashboard figures and the session", () => {
  it("shows none of the manager's figures to the finance user who signs in next", async () => {
    const financeFigures = holdResponse();
    server.use(
      http.get(meUrl, ({ request }) =>
        HttpResponse.json(users[tokenOf(request)]),
      ),
      http.post(logoutUrl, () => new HttpResponse(null, { status: 204 })),
      http.post(loginUrl, () =>
        HttpResponse.json({
          token: "finance-token",
          user: users["finance-token"],
        }),
      ),
      http.get(weeklyUrl, async ({ request }) => {
        const token = tokenOf(request);
        if (token === "finance-token") await financeFigures.pending;
        return HttpResponse.json(figures[token].weekly);
      }),
      http.get(overdueUrl, async ({ request }) => {
        const token = tokenOf(request);
        if (token === "finance-token") await financeFigures.pending;
        return HttpResponse.json(figures[token].overdue);
      }),
    );
    renderSignedInManager();
    expect(await screen.findAllByText("R$ 184.500,00")).not.toHaveLength(0);

    await userEvent.click(await openAccount());
    await screen.findByRole("heading", { name: "Entrar no portal" });
    await userEvent.type(
      screen.getByLabelText("E-mail"),
      "finance@example.test",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "senha-do-teste-1");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    const panel = await screen.findByRole("tabpanel", { name: "Semana" });
    expect(within(panel).getAllByRole("status")[0]).toHaveTextContent(
      "Carregando…",
    );
    expect(document.body).not.toHaveTextContent("184.500,00");
    expect(document.body).not.toHaveTextContent("Manager Only Seller");

    financeFigures.release();

    expect(await screen.findAllByText("R$ 9.999,00")).not.toHaveLength(0);
    expect(document.body).not.toHaveTextContent("184.500,00");
    await userEvent.click(
      screen.getByRole("tab", { name: "Clientes em atraso" }),
    );
    expect(
      await screen.findByText("Nenhum cliente em atraso."),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("Manager Only Customer");
  });

  it.each(["api", "example"] as const)(
    "keeps the figures out of browser storage in %s mode",
    async (source) => {
      mode.source = source;
      server.use(
        http.get(meUrl, () => HttpResponse.json(users["manager-token"])),
        http.get(weeklyUrl, () =>
          HttpResponse.json(figures["manager-token"].weekly),
        ),
        http.get(overdueUrl, () =>
          HttpResponse.json(figures["manager-token"].overdue),
        ),
      );
      renderSignedInManager();
      const seller = source === "api" ? "Manager Only Seller" : "Lívia Prado";
      expect((await screen.findAllByText(seller)).length).toBeGreaterThan(0);

      const stored = storedValues().join("\n");
      expect(stored).not.toMatch(/sales-dashboard|R\$|Manager Only|Lívia/);
      expect(stored).not.toMatch(/\d{5,}/);
    },
  );
});
