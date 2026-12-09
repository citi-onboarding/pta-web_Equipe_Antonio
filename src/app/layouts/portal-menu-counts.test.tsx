import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";
import {
  keepPortalMenuOpen,
  menuEntryLabel,
} from "@/shared/testing/portal-shell";

import type { PortalRole } from "../navigation";
import { PortalClientsContext } from "../session/portal-clients";
import { AppLayout } from "./app-layout";

const mode = vi.hoisted(() => ({ source: "api" as "api" | "example" }));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_SALES_DASHBOARD_SOURCE() {
        return mode.source;
      },
      get VITE_ORDERS_SOURCE() {
        return mode.source;
      },
      get VITE_CUSTOMER_LOOKUP_SOURCE() {
        return mode.source;
      },
    },
  };
});

const apiOrigin = "http://localhost:3001";
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;
const queueUrl = `${apiOrigin}/api/v1/finance-queue`;

type Answer = () => Response | Promise<Response>;

function overdueBody(count: number) {
  return {
    asOf: "2026-12-07",
    customers: Array.from({ length: count }, (_, index) => ({
      customerCode: `C-${index}`,
      companyName: `Company ${index}`,
      seller: "Seller A",
      state: "PE",
      overdueCents: 10_000,
      maxDaysOverdue: 10,
      receivables: [
        {
          number: index,
          amountCents: 10_000,
          dueOn: "2026-11-27",
          daysOverdue: 10,
        },
      ],
    })),
  };
}

function queueBody(count: number) {
  return {
    orders: Array.from({ length: count }, (_, index) => ({
      id: crypto.randomUUID(),
      customer: { code: `C-${index}`, companyName: `Company ${index}` },
      seller: "V004",
      totalCents: 300_000,
      availableCents: 100_000,
      creditLimitCents: 1_000_000,
      exceedsCents: 200_000,
      exceedsBasisPoints: 2000,
      withinApprovalCeiling: true,
      justification: "Sample justification.",
      forwardedAt: "2026-12-04T13:30:00Z",
    })),
  };
}

function serve({ overdue, queue }: { overdue?: Answer; queue?: Answer }) {
  const requested: string[] = [];
  server.use(
    http.get(overdueUrl, ({ request }) => {
      requested.push(new URL(request.url).pathname);
      return overdue?.() ?? HttpResponse.json(overdueBody(0));
    }),
    http.get(queueUrl, ({ request }) => {
      requested.push(new URL(request.url).pathname);
      return queue?.() ?? HttpResponse.json(queueBody(0));
    }),
  );
  return requested;
}

function renderMenu(role: PortalRole) {
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: () => ({ Authorization: "Bearer menu-token" }),
    }),
  };
  const router = createMemoryRouter(
    [
      {
        element: (
          <AppLayout
            user={{
              id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
              email: "person@example.com",
              role,
            }}
            onSignOut={() => undefined}
            signingOut={false}
            erpSyncClient={clients.protectedClient}
          />
        ),
        children: [{ path: "*", element: <h1>Page</h1> }],
      },
    ],
    { initialEntries: ["/clientes"] },
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  /** Resolves once the menu's count has an answer, success or failure. */
  const settled = (key: string) =>
    vi.waitFor(() =>
      expect(
        queryClient
          .getQueryCache()
          .getAll()
          .find((query) => query.queryKey.includes(key))?.state.status,
      ).toMatch(/^(success|error)$/),
    );
  return { settled };
}

const menu = () =>
  within(screen.getByRole("navigation", { name: "Menu principal" }));

function entry(label: string) {
  const link = menu()
    .getAllByRole("link")
    .find((candidate) => menuEntryLabel(candidate) === label);
  if (!link) throw new Error(`No menu entry ${label}.`);
  return link;
}

beforeEach(() => {
  keepPortalMenuOpen();
});

describe("menu counts", () => {
  it("counts a seller's own overdue customers in the link's name", async () => {
    const requested = serve({
      overdue: () => HttpResponse.json(overdueBody(2)),
    });
    renderMenu("SELLER");

    expect(
      await menu().findByRole("link", {
        name: "Clientes em atraso (2 clientes)",
      }),
    ).toHaveAttribute("href", "/clientes-em-atraso");
    expect(entry("Clientes em atraso")).toHaveTextContent(/2$/);
    expect(requested).toEqual(["/api/v1/sales-dashboard/overdue-customers"]);
  });

  it("says one customer in the singular", async () => {
    serve({ overdue: () => HttpResponse.json(overdueBody(1)) });
    renderMenu("SELLER");
    expect(
      await menu().findByRole("link", {
        name: "Clientes em atraso (1 cliente)",
      }),
    ).toBeVisible();
  });

  it.each(["FINANCE", "MANAGER"] as const)(
    "counts the orders waiting for finance for %s, and nothing else",
    async (role) => {
      const requested = serve({
        queue: () => HttpResponse.json(queueBody(3)),
      });
      renderMenu(role);

      expect(
        await menu().findByRole("link", {
          name: "Fila do financeiro (3 pedidos aguardando)",
        }),
      ).toHaveAttribute("href", "/fila-do-financeiro");
      expect(requested).toEqual(["/api/v1/finance-queue"]);
    },
  );

  it.each(["SELLER", "FINANCE", "MANAGER"] as const)(
    "counts no sample data for %s, which the menu could not label",
    async (role) => {
      mode.source = "example";
      try {
        const requested = serve({});
        renderMenu(role);
        const label =
          role === "SELLER" ? "Clientes em atraso" : "Fila do financeiro";
        await menu().findByRole("link", { name: label });
        const link = entry(label);
        expect(link).toHaveAccessibleName(label);
        expect(link).not.toHaveTextContent(/\d/);
        expect(requested).toEqual([]);
      } finally {
        mode.source = "api";
      }
    },
  );

  it("asks nothing for an administrator", async () => {
    const requested = serve({});
    renderMenu("ADMIN");
    expect(await menu().findByRole("link", { name: "Usuários" })).toBeVisible();
    expect(requested).toEqual([]);
  });

  it("shows no number while the count loads", async () => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    serve({
      queue: async () => {
        await held;
        return HttpResponse.json(queueBody(1));
      },
    });
    renderMenu("FINANCE");

    const link = entry("Fila do financeiro");
    expect(link).toHaveAccessibleName("Fila do financeiro");
    expect(link).not.toHaveTextContent(/\d/);
    release();
    expect(
      await menu().findByRole("link", {
        name: "Fila do financeiro (1 pedido aguardando)",
      }),
    ).toBeVisible();
  });

  it("shows no number, never a zero, when the count fails", async () => {
    let answered = false;
    serve({
      overdue: () => {
        answered = true;
        return HttpResponse.json({ title: "Error" }, { status: 500 });
      },
    });
    renderMenu("SELLER");
    await vi.waitFor(() => expect(answered).toBe(true));
    await vi.waitFor(() =>
      expect(entry("Clientes em atraso")).toHaveAccessibleName(
        "Clientes em atraso",
      ),
    );
    expect(entry("Clientes em atraso")).not.toHaveTextContent(/\d/);
  });

  it("shows no number when nothing waits", async () => {
    serve({ queue: () => HttpResponse.json(queueBody(0)) });
    const { settled } = renderMenu("MANAGER");
    await settled("finance-queue");
    const link = entry("Fila do financeiro");
    expect(link).toHaveAccessibleName("Fila do financeiro");
    expect(link).not.toHaveTextContent(/\d/);
  });
});
