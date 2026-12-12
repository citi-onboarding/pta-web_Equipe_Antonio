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
    creditLimitCents: 10_000_000,
    exceedsBasisPoints: 180,
    withinApprovalCeiling: true,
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

const queueName = "Pedidos aguardando o financeiro";
const rows = () =>
  within(screen.getByRole("list", { name: queueName })).getAllByRole(
    "listitem",
  );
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
      expect(first).toHaveTextContent("Espera há 2 horas");
      const time = first.querySelector("time");
      expect(time).toHaveAttribute("datetime", "2026-12-06T10:00:00.000Z");
      expect(time).toHaveTextContent(/^06\/12 às 07h00$/);
      expect(time?.parentElement).toHaveTextContent(/^desde 06\/12 às 07h00$/);
      expect(second).toHaveTextContent("Cliente 2");
      expect(second).toHaveTextContent("−R$ 1.200,00");
      expect(third).toHaveTextContent("Cliente 3");
      expect(third).toHaveTextContent("Espera há 1 dia");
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

  it("paints the excess as bad only when the order passes the limit", async () => {
    serve({
      orders: [
        row(1, {
          totalCents: 2_500_000,
          exceedsCents: 0,
          exceedsBasisPoints: 0,
        }),
        row(2, { exceedsCents: 180_000 }),
      ],
    });
    renderQueue();

    await screen.findByText("Cliente 1");
    const excess = (card: HTMLElement) =>
      within(card).getAllByRole("definition")[3];
    const [inside, over] = rows();
    expect(excess(inside)).toHaveTextContent("R$ 0,00");
    expect(excess(inside)).not.toHaveClass("text-bad");
    expect(excess(inside)).toHaveClass("text-ink");
    expect(excess(over)).toHaveTextContent("R$ 1.800,00");
    expect(excess(over)).toHaveClass("text-bad");
    expect(
      [...(inside.querySelector(".queue-bar")?.children ?? [])].map(
        (part) => (part as HTMLElement).dataset.part,
      ),
    ).toEqual(["available"]);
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

  it("names each card after its customer and shows the code with the seller", async () => {
    serve({ orders: [row(1)] });
    renderQueue();

    await screen.findByText("Cliente 1");
    const [first] = rows();
    expect(
      within(first).getByRole("article", { name: "Cliente 1" }),
    ).toBeVisible();
    expect(within(first).getByText("C001 · Patrícia Lins")).toBeVisible();
    expect(
      within(first)
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual(["Limite", "Total", "Disponível", "Passou", "Justificativa"]);
    expect(
      within(first)
        .getAllByRole("definition")
        .map((definition) => definition.textContent),
    ).toEqual([
      "R$\u00a0100.000,00",
      "R$\u00a026.800,00",
      "R$\u00a025.000,00",
      "R$\u00a01.800,00 · 1,8% do limite",
      "Justificativa do pedido 1",
    ]);
  });

  it("splits the bar between the available part and the excess", async () => {
    serve({
      orders: [
        row(1, { availableCents: 180_000, exceedsCents: 180_000 }),
        row(2, { availableCents: -120_000, exceedsCents: 3_800_000 }),
        row(3, { totalCents: 0, availableCents: 0, exceedsCents: 0 }),
      ],
    });
    renderQueue();

    await screen.findByText("Cliente 1");
    const parts = (card: HTMLElement) => {
      const bar = card.querySelector<HTMLElement>(".queue-bar");
      expect(bar).toHaveAttribute("aria-hidden", "true");
      return [...(bar?.children ?? [])].map((part) => [
        (part as HTMLElement).dataset.part,
        Number((part as HTMLElement).style.flexGrow),
      ]);
    };
    const [first, second, third] = rows();
    expect(parts(first)).toEqual([
      ["available", 180_000],
      ["exceeds", 180_000],
    ]);
    expect(parts(second)).toEqual([["exceeds", 3_800_000]]);
    expect(parts(third)).toEqual([]);
  });

  it("lets the long texts wrap and keeps every class apart", async () => {
    serve({ orders: [row(1)] });
    renderQueue();

    await screen.findByText("Cliente 1");
    const [first] = rows();
    // The long texts may shrink and wrap; the figures keep their digits aligned.
    expect(within(first).getByText("Cliente 1")).toHaveClass(
      "min-w-0",
      "break-words",
    );
    expect(within(first).getByText("Justificativa do pedido 1")).toHaveClass(
      "min-w-0",
      "break-words",
    );
    expect(within(first).getByText("R$ 26.800,00")).toHaveClass("tabular-nums");
    for (const element of first.querySelectorAll("[class]"))
      expect(element.getAttribute("class")).not.toMatch(
        /\S(min-w-0|tabular-nums|break-words)/,
      );
  });

  it("renders the first page and adds the rest on Ver mais", async () => {
    serve({
      orders: Array.from({ length: 50 }, (_unused, index) => row(index + 1)),
    });
    renderQueue();
    const user = userEvent.setup();

    await screen.findByText("Cliente 25");
    expect(rows()).toHaveLength(25);
    await user.click(
      screen.getByRole("button", { name: "Ver mais 25 pedidos" }),
    );
    expect(await screen.findByText("Cliente 50")).toBeVisible();
    expect(rows()).toHaveLength(50);
  });
});

describe("the queue heading", () => {
  it("frames the title and counts the waiting orders beside Atualizar", async () => {
    serve({ orders: [row(1), row(2), row(3)] });
    renderQueue();

    expect(
      await screen.findByText("Crédito · pedidos acima do limite"),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Pedidos que passaram do limite do cliente e esperam uma decisão, do mais antigo para o mais novo.",
      ),
    ).toBeVisible();
    const count = await screen.findByText("3 pedidos aguardando");
    expect(screen.queryByText(/^Dados de exemplo/)).not.toBeInTheDocument();
    expect(count.parentElement).toContainElement(
      screen.getByRole("button", { name: "Atualizar" }),
    );
  });

  it("counts one order in the singular", async () => {
    serve({ orders: [row(1)] });
    renderQueue();

    expect(await screen.findByText("1 pedido aguardando")).toBeVisible();
  });
});

describe("T08 the queue states", () => {
  it("says the queue is empty", async () => {
    serve({ orders: [] });
    renderQueue();

    expect(await screen.findByText(emptyText)).toBeVisible();
    expect(
      screen.queryByRole("list", { name: queueName }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/aguardando$/)).not.toBeInTheDocument();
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
    expect(
      screen.queryByRole("list", { name: queueName }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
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

describe("S3-12 finance ceiling in the queue", () => {
  it("shows the limit, the order total and the excess on each card and in its decisions", async () => {
    serve({
      orders: [
        row(1, {
          customer: { code: "C001", companyName: "Obras Pitanga" },
          creditLimitCents: 10_000_000,
          totalCents: 6_000_000,
          availableCents: 4_500_000,
          exceedsCents: 1_500_000,
          exceedsBasisPoints: 1500,
        }),
        row(2, { exceedsBasisPoints: 3200, withinApprovalCeiling: false }),
      ],
    });
    renderQueue();

    const first = within(
      await screen.findByRole("article", { name: "Obras Pitanga" }),
    );
    const second = within(screen.getByRole("article", { name: "Cliente 2" }));
    expect(first.getByText("Limite", { exact: true })).toBeVisible();
    expect(first.getByText(/^R\$\s100\.000,00$/)).toBeVisible();
    expect(first.getByText(/^R\$\s60\.000,00$/)).toBeVisible();
    expect(
      first.getByText(/^R\$\s15\.000,00\s*·\s*15% do limite$/),
    ).toBeVisible();
    expect(
      first.getByText(
        /^Limite R\$\s100\.000,00\s*·\s*Pedido R\$\s60\.000,00\s*·\s*Passa 15% do limite$/,
      ),
    ).toBeVisible();
    expect(
      first.getByRole("button", { name: "Aprovar pedido de Obras Pitanga" }),
    ).toBeEnabled();
    expect(
      first.getByRole("button", { name: "Recusar pedido de Obras Pitanga" }),
    ).toBeEnabled();
    expect(second.getByText(/· 32% do limite$/)).toBeVisible();
    expect(second.getByRole("note")).toHaveTextContent(
      "Precisa da diretoria: passa 32% do limite",
    );
    expect(
      second.queryByRole("button", { name: /^Aprovar/ }),
    ).not.toBeInTheDocument();
  });

  it.each([
    [2000, true, "20% do limite"],
    [2001, false, "20,01% do limite"],
    [null, false, "sem limite"],
  ] as const)(
    "shows the server's ceiling result for %s basis points",
    async (basisPoints, withinCeiling, percent) => {
      serve({
        orders: [
          row(1, {
            creditLimitCents: basisPoints === null ? -1 : 10_000_000,
            exceedsBasisPoints: basisPoints,
            withinApprovalCeiling: withinCeiling,
          }),
        ],
      });
      renderQueue();

      const card = within(
        await screen.findByRole("article", { name: "Cliente 1" }),
      );
      const approve = card.queryByRole("button", { name: /^Aprovar/ });
      expect(
        card.getByText((text) => text.endsWith(`· ${percent}`)),
      ).toBeVisible();
      expect(card.getByRole("button", { name: /^Recusar/ })).toBeEnabled();
      if (withinCeiling) expect(approve).toBeEnabled();
      else {
        expect(approve).not.toBeInTheDocument();
        expect(card.getByRole("note")).toHaveTextContent(
          basisPoints === null
            ? "Precisa da diretoria: o cliente está sem limite de crédito."
            : "Precisa da diretoria: passa 20,01% do limite",
        );
      }
    },
  );

  it("reports invalid queue data when a ceiling field is missing", async () => {
    serve({ orders: [row(1, { withinApprovalCeiling: undefined })] });
    renderQueue();

    expect(await screen.findByText(errorText)).toBeVisible();
    expect(
      screen.queryByRole("list", { name: queueName }),
    ).not.toBeInTheDocument();
  });
});

describe("the control panel", () => {
  it("shows the tiles, filters by situation and clears the filters", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00.000Z"));
    serve({
      orders: [
        row(1, { forwardedAt: "2026-12-10T08:00:00.000Z" }),
        row(2, { forwardedAt: "2026-12-01T08:00:00.000Z" }),
        row(3, { forwardedAt: "2026-12-01T09:00:00.000Z" }),
      ],
    });
    renderQueue();

    await screen.findByText("Cliente 1");
    const tiles = screen.getByRole("region", { name: "Resumo da fila" });
    expect(tiles).toHaveTextContent("Na fila");
    expect(tiles).toHaveTextContent("2 parados há 7+ dias");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const late = screen.getByRole("button", { name: /Parados há 7\+ dias/ });
    await user.click(late);
    expect(late).toHaveAttribute("aria-pressed", "true");
    expect(rows()).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(rows()).toHaveLength(3);
    expect(late).toHaveAttribute("aria-pressed", "false");
  });
});
