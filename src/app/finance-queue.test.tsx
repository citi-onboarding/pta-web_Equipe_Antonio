import { QueryClientProvider } from "@tanstack/react-query";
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

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      VITE_ORDERS_SOURCE: "api",
      VITE_CUSTOMER_LOOKUP_SOURCE: "api",
    },
  };
});

const origin = "http://localhost:3001";
const queueEndpoint = `${origin}/api/v1/finance-queue`;
const userId = "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70";

type Role = "SELLER" | "MANAGER" | "FINANCE" | "ADMIN";

function row(index: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `7f0c3a52-2f1e-4d45-8d3b-6a4a9d7a1e${String(index).padStart(2, "0")}`,
    customer: { code: `C00${index}`, companyName: `Cliente ${index}` },
    seller: "Patrícia Lins",
    totalCents: 2_680_000,
    availableCents: 2_500_000,
    exceedsCents: 180_000,
    justification: `Justificativa do pedido ${index}`,
    forwardedAt: "2026-12-06T10:00:00.000Z",
    ...overrides,
  };
}

/** The server's queue; every read of it is counted. */
function serve(body: unknown, status = 200) {
  const api = { reads: 0, decisions: 0 };
  server.use(
    http.get(queueEndpoint, () => {
      api.reads += 1;
      return HttpResponse.json(body as object, { status });
    }),
    http.post(`${origin}/api/v1/orders/:id/:action`, () => {
      api.decisions += 1;
      return HttpResponse.error();
    }),
  );
  return api;
}

function renderQueue(role: Role = "FINANCE") {
  const cache = createQueryClient();
  cache.setQueryData(sessionQueryKey, {
    id: userId,
    email: "user@example.test",
    role,
  });
  writeSessionToken("session-token");
  const clients = {
    publicClient: createApiClient({ baseUrl: origin }),
    protectedClient: createApiClient({
      baseUrl: origin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  };
  const router = createMemoryRouter(portalRoutes, {
    initialEntries: ["/fila-do-financeiro"],
  });
  render(
    <QueryClientProvider client={cache}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
}

const rows = () => screen.getAllByRole("row").slice(1);
const emptyText = "Nenhum pedido aguardando o financeiro.";
const errorText = "Não foi possível carregar a fila.";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("T07 the queue rows", () => {
  it.each(["FINANCE", "MANAGER"] as const)(
    "shows each waiting order in the server order to %s",
    async (role) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-06T12:00:00.000Z"));
      serve({
        orders: [
          row(1, {
            customer: { code: "C0010", companyName: "Elétrica Suape" },
          }),
          row(2, { availableCents: -120_000, exceedsCents: 3_800_000 }),
          row(3, { forwardedAt: "2026-12-05T09:00:00.000Z" }),
        ],
      });
      renderQueue(role);

      await screen.findByText("Elétrica Suape");
      const [first, second, third] = rows();
      expect(first).toHaveTextContent("Elétrica Suape");
      expect(first).toHaveTextContent("C0010");
      expect(first).toHaveTextContent("Patrícia Lins");
      expect(first).toHaveTextContent("R$ 26.800,00");
      expect(first).toHaveTextContent("R$ 25.000,00");
      expect(first).toHaveTextContent("R$ 1.800,00");
      expect(first).toHaveTextContent("Justificativa do pedido 1");
      expect(first).toHaveTextContent("há 2 h");
      const time = first.querySelector("time");
      expect(time).toHaveAttribute("datetime", "2026-12-06T10:00:00.000Z");
      expect(time).toHaveTextContent("06/12 às 07h00");
      expect(second).toHaveTextContent("Cliente 2");
      expect(second).toHaveTextContent("−R$ 1.200,00");
      expect(third).toHaveTextContent("Cliente 3");
      expect(third).toHaveTextContent("há 1 d");
    },
  );

  it("links each row to its order", async () => {
    serve({ orders: [row(1), row(2)] });
    renderQueue();

    await screen.findByText("Cliente 1");
    const [first, second] = rows();
    const link = within(first).getByRole("link", {
      name: "Ver pedido de Cliente 1",
    });
    expect(link).toHaveTextContent(/^Ver pedido$/);
    expect(link).toHaveAttribute("href", `/pedidos/${row(1).id}`);
    expect(
      within(second).getByRole("link", { name: "Ver pedido de Cliente 2" }),
    ).toHaveAttribute("href", `/pedidos/${row(2).id}`);
  });

  it("shows a zero excess as R$ 0,00", async () => {
    serve({ orders: [row(1, { exceedsCents: 0 })] });
    renderQueue();

    await screen.findByText("Cliente 1");
    expect(rows()[0]).toHaveTextContent("R$ 0,00");
  });

  it("shows the justification as plain text and lets it wrap", async () => {
    const text = '<b>x</b> & "y"';
    serve({
      orders: [row(1, { justification: text }), row(2)],
    });
    renderQueue();

    const cell = await screen.findByText(text);
    expect(document.querySelector("b")).toBeNull();
    expect(cell.className).toMatch(/break-words/);
    expect(cell.className).toMatch(/min-w-0/);
    expect(within(rows()[0]).getByText("Cliente 1").className).toMatch(
      /break-words/,
    );
  });

  it("gives every cell its own classes, joined by spaces", async () => {
    serve({ orders: [row(1)] });
    renderQueue();

    await screen.findByText("Cliente 1");
    const [first] = rows();
    const cellOf = (text: string) =>
      within(first).getByText(text).closest("td");
    // The wide cells span the card and may shrink; the long text wraps.
    expect(cellOf("Cliente 1")).toHaveClass(
      "col-span-2",
      "min-w-0",
      "break-words",
    );
    expect(cellOf("Justificativa do pedido 1")).toHaveClass(
      "col-span-2",
      "min-w-0",
      "break-words",
    );
    expect(cellOf("Patrícia Lins")).toHaveClass("col-span-2", "min-w-0");
    // The numbers line up with the headers on the table layout.
    expect(cellOf("R$ 26.800,00")).toHaveClass(
      "min-w-0",
      "lg:p-2",
      "tabular-nums",
    );
    for (const cell of first.querySelectorAll("td"))
      expect(cell.className).not.toMatch(/\S(min-w-0|tabular-nums)/);
  });

  it("renders fifty rows", async () => {
    serve({
      orders: Array.from({ length: 50 }, (_unused, index) => row(index + 1)),
    });
    renderQueue();

    await screen.findByText("Cliente 50");
    expect(rows()).toHaveLength(50);
  });
});

describe("T08 the queue states", () => {
  it("says the queue is empty", async () => {
    serve({ orders: [] });
    renderQueue();

    expect(await screen.findByText(emptyText)).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("says it is loading while the answer is pending", async () => {
    server.use(http.get(queueEndpoint, () => new Promise(() => {})));
    renderQueue();

    expect(await screen.findByText("Carregando a fila…")).toBeVisible();
  });

  it.each([
    ["a 500", () => HttpResponse.json({}, { status: 500 })],
    ["a 403", () => HttpResponse.json({}, { status: 403 })],
    ["a network error", () => HttpResponse.error()],
    [
      "a missing field",
      () => HttpResponse.json({ orders: [row(1, { seller: undefined })] }),
    ],
    [
      "a total as a string",
      () => HttpResponse.json({ orders: [row(1, { totalCents: "26800" })] }),
    ],
    [
      "an id that is not a UUID",
      () => HttpResponse.json({ orders: [row(1, { id: "1" })] }),
    ],
    [
      "a date that is not a date",
      () =>
        HttpResponse.json({
          orders: [row(1), row(2, { forwardedAt: "ontem" })],
        }),
    ],
  ])("shows a read error for %s and no row", async (_name, answer) => {
    server.use(http.get(queueEndpoint, answer));
    renderQueue();

    expect(await screen.findByText(errorText)).toBeVisible();
    expect(screen.queryByRole("row")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tentar de novo" }),
    ).toBeVisible();
  });

  it("reads again on Tentar de novo and sends no decision", async () => {
    const api = serve({ orders: [row(1)] });
    let answers = 0;
    server.use(
      http.get(queueEndpoint, () =>
        answers++ === 0
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json({ orders: [row(1)] }),
      ),
    );
    renderQueue();
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Tentar de novo" }),
    );

    expect(await screen.findByText("Cliente 1")).toBeVisible();
    expect(answers).toBe(2);
    expect(api.decisions).toBe(0);
  });

  it("reads again on Atualizar and sends no decision", async () => {
    const api = serve({ orders: [row(1)] });
    renderQueue();
    const user = userEvent.setup();

    await screen.findByText("Cliente 1");
    await user.click(screen.getByRole("button", { name: "Atualizar" }));

    await waitFor(() => expect(api.reads).toBe(2));
    expect(api.decisions).toBe(0);
  });
});

describe("T15 who reads the queue", () => {
  it.each(["SELLER", "ADMIN"] as const)(
    "sends no request to the queue for %s and shows no access",
    async (role) => {
      const api = serve({ orders: [row(1)] });
      renderQueue(role);

      expect(
        await screen.findByRole("heading", {
          name: "Você não tem acesso a esta página",
        }),
      ).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(api.reads).toBe(0);
      expect(screen.queryByText("Cliente 1")).not.toBeInTheDocument();
    },
  );
});
