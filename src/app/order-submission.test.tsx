import {
  focusManager,
  onlineManager,
  QueryClientProvider,
} from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { setErrorReporter } from "@/shared/lib/report-error";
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
const id = "0f104afd-213b-4d73-a857-d24f8c047f7a";
const endpoint = `${origin}/api/v1/orders/${id}`;
const problem = "https://node-boilerplate.dev/problems/";

const line = {
  productCode: "P00012",
  description: "Cabo de teste",
  unit: "UN",
  quantity: 40,
  unitPriceCents: 1890,
  subtotalCents: 75_600,
  needsReview: false,
};
const created = {
  fromStatus: null,
  toStatus: "DRAFT",
  changedBy: { name: "Patrícia", role: "SELLER" },
  changedAt: "2026-12-04T10:00:00-03:00",
  note: null,
};

function change(fromStatus: string, toStatus: string, note: string | null) {
  return {
    ...created,
    fromStatus,
    toStatus,
    changedAt: "2026-12-04T11:00:00-03:00",
    note,
  };
}

function detail(overrides: Record<string, unknown> = {}) {
  return {
    id,
    status: "DRAFT",
    customer: { code: "C0007", companyName: "Elétrica Suape" },
    items: [line],
    totalCents: 75_600,
    credit: { availableCents: 2_000_000, exceedsCents: 0 },
    history: [created],
    submissionEnabled: true,
    ...overrides,
  };
}

function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

type Posted = { action: string; quote: string | null; body: string };

/** One order on the server: what a read answers and what each send answers. */
function serve(initial = detail()) {
  const api = {
    order: initial as ReturnType<typeof detail> & Record<string, unknown>,
    posts: [] as Posted[],
    reads: 0,
    holdReads: null as Promise<void> | null,
    failRead: null as null | (() => Response),
    answers: [] as Array<() => Response | Promise<Response>>,
  };
  server.use(
    http.get(endpoint, async () => {
      api.reads += 1;
      if (api.holdReads) await api.holdReads;
      if (api.failRead) return api.failRead();
      return HttpResponse.json(api.order);
    }),
    http.post(`${endpoint}/:action`, async ({ request, params }) => {
      api.posts.push({
        action: String(params.action),
        quote: request.headers.get("Order-Price-Quote"),
        body: await request.text(),
      });
      const answer = api.answers.shift();
      return answer ? answer() : HttpResponse.error();
    }),
    http.put(`${endpoint}/items`, async ({ request }) => {
      const { items } = (await request.json()) as {
        items: { quantity: number }[];
      };
      const lines = items.map(({ quantity }) => ({
        ...line,
        quantity,
        subtotalCents: quantity * line.unitPriceCents,
      }));
      const totalCents = lines.reduce((sum, l) => sum + l.subtotalCents, 0);
      api.order = detail({ items: lines, totalCents });
      // A replacement answers the order without its history or sending flag.
      return HttpResponse.json({
        id: api.order.id,
        status: api.order.status,
        customer: api.order.customer,
        items: lines,
        totalCents,
        credit: api.order.credit,
      });
    }),
    http.get(`${origin}/api/v1/orders`, () =>
      HttpResponse.json({ orders: [], page: 1, totalPages: 0 }),
    ),
  );
  return api;
}

type Api = ReturnType<typeof serve>;

/** The ERP accepts: the next read shows the order as the server then has it. */
function accepts(
  api: Api,
  { valuesChanged = false, read = {} as Record<string, unknown> } = {},
) {
  return () => {
    api.order = { ...api.order, status: "SENT", ...read };
    return HttpResponse.json({
      status: "SENT",
      erpOrderNumber: 70001,
      valuesChanged,
    });
  };
}

function refuses(
  status: number,
  type?: string,
  extra: Record<string, unknown> = {},
  headers?: Record<string, string>,
) {
  return () =>
    HttpResponse.json(
      {
        ...(type ? { type: `${problem}${type}` } : {}),
        title: "Problem",
        status,
        detail: "Server detail.",
        instance: "/",
        ...extra,
      },
      { status, headers },
    );
}

/** Applies what the server stored before answering. */
function after(
  api: Api,
  order: Record<string, unknown>,
  answer: () => Response,
) {
  return () => {
    api.order = { ...api.order, ...order };
    return answer();
  };
}

const sellerId = "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70";

type Page = {
  router: ReturnType<typeof createMemoryRouter>;
  /** Reloads the tab: a new page with what the tab keeps, and nothing else. */
  reload: (userId?: string) => Page;
};

function renderOrder(
  role: "SELLER" | "MANAGER" | "FINANCE" = "SELLER",
  path = `/pedidos/${id}`,
  userId = sellerId,
): Page {
  const cache = createQueryClient();
  cache.setQueryData(sessionQueryKey, {
    id: userId,
    email: "seller@example.test",
    role,
  });
  writeSessionToken("seller-token");
  // A reload ends the page: an answer to a request it made never arrives.
  let open = true;
  const untilReload: typeof fetch = (input, init) =>
    new Promise((resolve, reject: (reason: unknown) => void) => {
      globalThis.fetch(input, init).then(
        (response) => open && resolve(response),
        (reason: unknown) => open && reject(reason),
      );
    });
  const clients = {
    publicClient: createApiClient({ baseUrl: origin }),
    protectedClient: createApiClient({
      baseUrl: origin,
      getAuthHeaders: sessionAuthHeaders,
      fetch: untilReload,
    }),
  };
  const router = createMemoryRouter(portalRoutes, { initialEntries: [path] });
  const view = render(
    <QueryClientProvider client={cache}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return {
    router,
    reload: (nextUserId = userId) => {
      open = false;
      const current = router.state.location.pathname;
      view.unmount();
      return renderOrder(role, current, nextUserId);
    },
  };
}

function fakeTime() {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function pass(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

const button = (name: string) => screen.queryByRole("button", { name });
const removeItem = "Remover item: Cabo de teste";
const findButton = (name: string) => screen.findByRole("button", { name });
const loaded = () => screen.findByRole("heading", { name: "Histórico" });

/** Present and taking clicks: neither unavailable nor waiting for a save. */
function usable(name: string) {
  const found = button(name);
  return (
    found !== null &&
    found.getAttribute("aria-disabled") !== "true" &&
    found.getAttribute("aria-busy") !== "true"
  );
}

function alerts() {
  return screen
    .queryAllByRole("alert")
    .map((alert) => alert.textContent)
    .join(" | ")
    .replace(/\s+/g, " ");
}

function pageText() {
  return (document.body.textContent ?? "").replace(/\s+/g, " ");
}

async function leaveAndReturn(router: ReturnType<typeof createMemoryRouter>) {
  await act(() => router.navigate("/pedidos"));
  await act(() => router.navigate(`/pedidos/${id}`));
}

const uncertain =
  "Não foi possível confirmar o envio. Confira o status antes de enviar de novo.";
const sentText = "Enviado ao ERP · nº 70001";
const changedValuesText =
  "O ERP aplicou preços diferentes dos confirmados. O pedido mostra os valores do ERP.";

const priceConflict = (quote: string, newUnit = 1940) =>
  refuses(
    409,
    "order-prices-changed",
    {
      items: [
        {
          productCode: "P00012",
          oldUnitPriceCents: 1890,
          newUnitPriceCents: newUnit,
        },
      ],
      newTotalCents: newUnit * 40,
    },
    { "Order-Price-Quote": quote },
  );

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
  focusManager.setFocused(undefined);
  sessionStorage.clear();
});

describe("T01 a slow successful send", () => {
  it.each([
    ["no ERP number", {}],
    ["a null ERP number", { erpOrderNumber: null }],
  ])("keeps the sent number after a reread with %s", async (_name, read) => {
    const api = serve();
    const held = gate();
    api.answers.push(async () => {
      await held.wait;
      return accepts(api, { read })();
    });
    const user = fakeTime();
    const { router } = renderOrder();

    await user.click(await findButton("Enviar ao ERP"));
    await pass(15_000);

    expect(screen.getByText("Enviando…")).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);
    expect(usable(removeItem)).toBe(false);
    expect(screen.getByLabelText("Quantidade de P00012")).toHaveAttribute(
      "readonly",
    );
    expect(api.posts).toEqual([{ action: "submit", quote: null, body: "" }]);

    const reads = api.reads;
    await act(async () => held.open());

    expect(await screen.findByText(sentText)).toBeVisible();
    await waitFor(() => expect(api.reads).toBeGreaterThan(reads));
    expect(screen.getByRole("heading", { name: "Pedido" })).toBeVisible();
    expect(
      screen.queryByText("Este pedido não está mais em montagem."),
    ).not.toBeInTheDocument();
    expect(button(removeItem)).not.toBeInTheDocument();

    await leaveAndReturn(router);

    expect(await screen.findByText(sentText)).toBeVisible();
  });

  it("shows the number of the order after a reload", async () => {
    serve(detail({ status: "SENT", erpOrderNumber: 70001 }));
    renderOrder();

    expect(await screen.findByText(sentText)).toBeVisible();
  });
});

describe("T03 one request for one send", () => {
  function hold(api: Api) {
    api.answers.push(() => new Promise<Response>(() => undefined));
  }

  it("ignores a double click", async () => {
    const api = serve();
    hold(api);
    renderOrder();
    const user = userEvent.setup();

    await user.dblClick(await findButton("Enviar ao ERP"));

    await screen.findByText("Enviando…");
    expect(api.posts).toHaveLength(1);
    expect(usable("Enviar ao ERP")).toBe(false);
  });

  it("ignores a repeated key press", async () => {
    const api = serve();
    hold(api);
    renderOrder();
    const user = userEvent.setup();

    (await findButton("Enviar ao ERP")).focus();
    await user.keyboard("{Enter}{Enter}");

    await screen.findByText("Enviando…");
    expect(api.posts).toHaveLength(1);
  });

  it("stays locked when the seller leaves and returns", async () => {
    const api = serve();
    hold(api);
    const { router } = renderOrder();
    const user = userEvent.setup();
    await user.click(await findButton("Enviar ao ERP"));
    await screen.findByText("Enviando…");

    await leaveAndReturn(router);
    await loaded();

    expect(screen.getByText("Enviando…")).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);
    expect(api.posts).toHaveLength(1);
  });

  it("confirms changed prices once", async () => {
    const api = serve();
    api.answers.push(priceConflict("quote-1"));
    hold(api);
    renderOrder();
    const user = userEvent.setup();
    await user.click(await findButton("Enviar ao ERP"));

    await user.dblClick(await findButton("Confirmar preços e enviar"));

    await screen.findByText("Enviando…");
    expect(api.posts).toHaveLength(2);
  });

  it("retries once", async () => {
    const api = serve(detail({ status: "SEND_ERROR" }));
    hold(api);
    renderOrder();
    const user = userEvent.setup();

    await user.dblClick(await findButton("Tentar de novo"));

    await screen.findByText("Enviando…");
    expect(api.posts).toEqual([{ action: "retry", quote: null, body: "" }]);
  });
});

describe("T05 blocked by credit", () => {
  it("shows the figures of the refusal, no way to send and a way to forward", async () => {
    const api = serve();
    api.answers.push(
      after(
        api,
        {
          status: "CREDIT_BLOCKED",
          totalCents: 2_680_000,
          credit: { availableCents: 2_500_000, exceedsCents: 180_000 },
        },
        refuses(409, "order-submit-blocked", {
          reasons: ["CREDIT_LIMIT"],
          credit: {
            availableCents: 2_500_000,
            totalCents: 2_680_000,
            exceedsCents: 180_000,
          },
        }),
      ),
    );
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));

    const notice = await screen.findByText(
      "Bloqueado por crédito: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00",
    );
    expect(notice.closest('[role="alert"]')).not.toBeNull();
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /Enviar ao ERP|Tentar/ }),
      ).not.toBeInTheDocument(),
    );
    expect(await findButton("Encaminhar ao financeiro")).toBeVisible();
    expect(pageText()).not.toContain("Bloqueado por crédito no envio.");
  });

  it.each([
    [
      { availableCents: 2_500_000, exceedsCents: 180_000 },
      "Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00",
    ],
    [
      { availableCents: 3_000_000, exceedsCents: 0 },
      "Bloqueado por crédito no envio. Crédito de hoje, sem os pedidos em trânsito: disponível R$ 30.000,00 · pedido R$ 26.800,00",
    ],
  ])("explains a blocked order opened later", async (credit, text) => {
    serve(detail({ status: "CREDIT_BLOCKED", totalCents: 2_680_000, credit }));
    renderOrder();

    expect(await screen.findByText(text)).toBeVisible();
    expect(
      screen.getByText("O bloqueio usou o crédito do momento do envio."),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /Enviar ao ERP|Tentar/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Encaminhar ao financeiro" }),
    ).toBeVisible();
  });
});

describe("T06 changed prices", () => {
  it("is confirmed inside the page with the quote of the conflict", async () => {
    const confirm = vi.spyOn(window, "confirm");
    const alert = vi.spyOn(window, "alert");
    const api = serve();
    api.answers.push(priceConflict("quote-1"), accepts(api));
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));

    const confirmButton = await findButton("Confirmar preços e enviar");
    expect(document.activeElement).toHaveRole("heading");
    expect(document.activeElement).toHaveTextContent(/preço/i);
    expect(screen.getByText(/R\$ 18,90 → R\$ 19,40/)).toBeVisible();
    expect(screen.getByText(/Novo total: R\$ 776,00/)).toBeVisible();
    expect(button("Enviar ao ERP")).not.toBeInTheDocument();
    expect(api.posts).toHaveLength(1);

    await user.click(confirmButton);

    const result = await screen.findByText(sentText);
    await waitFor(() =>
      expect(document.activeElement).toContainElement(result),
    );
    expect(api.posts).toHaveLength(2);
    expect(api.posts[1].quote).toBe("quote-1");
    expect(JSON.parse(api.posts[1].body)).toEqual({ confirmPrices: true });
    expect(confirm).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it("replaces the figures and the quote on a second conflict", async () => {
    const api = serve();
    api.answers.push(
      priceConflict("quote-1"),
      priceConflict("quote-2", 2000),
      accepts(api),
    );
    renderOrder();
    const user = userEvent.setup();
    await user.click(await findButton("Enviar ao ERP"));
    await user.click(await findButton("Confirmar preços e enviar"));

    expect(await screen.findByText(/R\$ 18,90 → R\$ 20,00/)).toBeVisible();
    await user.click(await findButton("Confirmar preços e enviar"));

    await screen.findByText(sentText);
    expect(api.posts.map((post) => post.quote)).toEqual([
      null,
      "quote-1",
      "quote-2",
    ]);
  });

  it("discards the review when an item changes", async () => {
    const api = serve();
    api.answers.push(priceConflict("quote-1"));
    renderOrder();
    const user = userEvent.setup();
    await user.click(await findButton("Enviar ao ERP"));
    await findButton("Confirmar preços e enviar");

    const quantity = screen.getByLabelText("Quantidade de P00012");
    await user.clear(quantity);
    await user.type(quantity, "50{Enter}");

    await waitFor(() =>
      expect(button("Confirmar preços e enviar")).not.toBeInTheDocument(),
    );
    expect(pageText()).not.toContain("→ R$ 19,40");
    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    expect(api.posts).toHaveLength(1);
  });
});

describe("T07 send error and retry", () => {
  async function failedSend(api: Api) {
    api.answers.unshift(
      after(api, { status: "SEND_ERROR" }, refuses(503, "order-send-failed")),
    );
    const user = fakeTime();
    renderOrder();
    await user.click(await findButton("Enviar ao ERP"));
    await waitFor(() => expect(usable("Tentar de novo")).toBe(true));
    return user;
  }

  it("waits for a click and then sends once", async () => {
    const api = serve();
    api.answers.push(accepts(api));
    const user = await failedSend(api);

    expect(alerts()).toContain("Erro de envio");
    await pass(300_000);
    expect(api.posts).toHaveLength(1);

    const reads = api.reads;
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByText(sentText)).toBeVisible();
    await waitFor(() => expect(api.reads).toBeGreaterThan(reads));
    expect(screen.getByText(sentText)).toBeVisible();
    expect(api.posts.map((post) => post.action)).toEqual(["submit", "retry"]);
  });

  describe("after a recent send error", () => {
    const failedAt = "2026-12-04T11:00:00-03:00";
    const waitText = "Aguarde alguns segundos para tentar de novo.";

    function failedOrder() {
      return serve(
        detail({
          status: "SEND_ERROR",
          history: [
            created,
            {
              ...change("SENDING", "SEND_ERROR", null),
              changedAt: failedAt,
            },
          ],
        }),
      );
    }

    it("keeps Tentar de novo off until 30 seconds have passed", async () => {
      const api = failedOrder();
      fakeTime();
      vi.setSystemTime(new Date("2026-12-04T11:00:10-03:00"));
      renderOrder();

      expect(await findButton("Tentar de novo")).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      expect(screen.getByText(waitText)).toBeVisible();

      await pass(19_000);
      expect(usable("Tentar de novo")).toBe(false);
      await pass(1_000);

      await waitFor(() => expect(usable("Tentar de novo")).toBe(true));
      expect(screen.queryByText(waitText)).not.toBeInTheDocument();
      expect(api.posts).toEqual([]);
    });

    it("waits no more than 30 seconds when the device clock is behind", async () => {
      const api = failedOrder();
      fakeTime();
      vi.setSystemTime(new Date("2026-12-04T10:50:00-03:00"));
      renderOrder();

      expect(await findButton("Tentar de novo")).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await pass(30_000);

      await waitFor(() => expect(usable("Tentar de novo")).toBe(true));
      expect(api.posts).toEqual([]);
    });
  });

  it("brings the editor back with the reason of a refused retry", async () => {
    const api = serve();
    const detailText = "O ERP recusou o produto P00099.";
    api.answers.push(
      after(
        api,
        {
          status: "DRAFT",
          history: [created, change("SENDING", "DRAFT", detailText)],
        },
        refuses(422, "order-refused-by-erp", { detail: detailText }),
      ),
    );
    const user = await failedSend(api);

    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(
      await screen.findByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    expect(screen.getByText(detailText)).toBeVisible();
  });
});

const customerReasons = [
  ["OVERDUE_RECEIVABLES", "O cliente tem título vencido."],
  ["CUSTOMER_INACTIVE", "O cliente está inativo no ERP."],
  ["CUSTOMER_BLOCKED", "O cliente está bloqueado no ERP."],
  ["CUSTOMER_NOT_FOUND", "O cliente não foi encontrado no ERP."],
] as const;
const figures = {
  availableCents: 2_500_000,
  totalCents: 2_680_000,
  exceedsCents: 180_000,
};

describe("T08 other block reasons", () => {
  function blocked(reasons: string[]) {
    return refuses(409, "order-submit-blocked", {
      reasons,
      credit: reasons.includes("CUSTOMER_NOT_FOUND") ? null : figures,
    });
  }

  it.each(customerReasons)("explains %s", async (reason, text) => {
    const api = serve();
    api.answers.push(blocked([reason]));
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));

    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByText("Envio bloqueado")).toBeVisible();
    expect(alerts()).toContain(text);
    expect(alerts()).not.toContain("R$");
    expect(
      screen.getByRole("heading", { name: "Pedido em montagem" }),
    ).toBeVisible();
    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
  });

  it("adds the figures when the limit is one of the reasons", async () => {
    const api = serve();
    api.answers.push(blocked(["CREDIT_LIMIT", "OVERDUE_RECEIVABLES"]));
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));

    expect(
      await screen.findByText(
        "Acima do limite: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00",
      ),
    ).toBeVisible();
    expect(screen.getByText("O cliente tem título vencido.")).toBeVisible();
  });

  it("drops the notice when an item changes", async () => {
    const api = serve();
    api.answers.push(blocked(["OVERDUE_RECEIVABLES"]));
    renderOrder();
    const user = userEvent.setup();
    await user.click(await findButton("Enviar ao ERP"));
    await screen.findByText("Envio bloqueado");
    await waitFor(() => expect(usable(removeItem)).toBe(true));

    await user.click(screen.getByRole("button", { name: removeItem }));

    await waitFor(() =>
      expect(screen.queryByText("Envio bloqueado")).not.toBeInTheDocument(),
    );
  });

  it("drops the notice when a new send starts", async () => {
    const api = serve();
    api.answers.push(
      blocked(["OVERDUE_RECEIVABLES"]),
      () => new Promise<Response>(() => undefined),
    );
    renderOrder();
    const user = userEvent.setup();
    await user.click(await findButton("Enviar ao ERP"));
    await screen.findByText("Envio bloqueado");
    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));

    await user.click(screen.getByRole("button", { name: "Enviar ao ERP" }));

    await screen.findByText("Enviando…");
    expect(screen.queryByText("Envio bloqueado")).not.toBeInTheDocument();
  });
});

describe("T09 refusals", () => {
  const reason = "O ERP recusou o produto P00099.";
  const refusedHistory = [created, change("SENDING", "DRAFT", reason)];

  it("shows the reason of the ERP once and keeps the draft editable", async () => {
    const api = serve();
    api.answers.push(
      after(
        api,
        { history: refusedHistory },
        refuses(422, "order-refused-by-erp", { detail: reason }),
      ),
    );
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));

    await screen.findByText(`Observação: ${reason}`);
    expect(screen.getAllByText(reason)).toHaveLength(1);
    expect(alerts()).toContain(reason);
    expect(pageText()).not.toContain("Última recusa do ERP:");
    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    expect(usable(removeItem)).toBe(true);
  });

  it("marks the products the ERP refused in their lines", async () => {
    const other = {
      ...line,
      productCode: "P00099",
      description: "Fio de outro teste",
    };
    const api = serve(detail({ items: [line, other] }));
    api.answers.push(
      after(
        api,
        { history: refusedHistory },
        refuses(422, "order-refused-by-erp", {
          detail: reason,
          productCodes: ["P00012"],
        }),
      ),
    );
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));

    await screen.findByText(`Observação: ${reason}`);
    const refusedLine = screen
      .getByText("Cabo de teste")
      .closest("li") as HTMLElement;
    const otherLine = screen
      .getByText("Fio de outro teste")
      .closest("li") as HTMLElement;
    expect(within(refusedLine).getByText("Recusado pelo ERP")).toBeVisible();
    expect(
      within(otherLine).queryByText("Recusado pelo ERP"),
    ).not.toBeInTheDocument();
  });

  it("recalls the last refusal after a reload", async () => {
    serve(detail({ history: refusedHistory }));
    renderOrder();
    await findButton("Enviar ao ERP");

    expect(pageText()).toContain(`Última recusa do ERP: ${reason}`);
  });

  it("forgets the refusal once something else happened", async () => {
    serve(
      detail({
        history: [...refusedHistory, change("DRAFT", "DRAFT", null)],
      }),
    );
    renderOrder();
    await findButton("Enviar ao ERP");

    expect(pageText()).not.toContain("Última recusa do ERP:");
  });

  it.each([
    [
      "unavailable products",
      refuses(422, "product-not-available", { productCodes: ["P00012"] }),
      "Produto indisponível para pedido: P00012.",
    ],
    [
      "another rule",
      refuses(422, "order-has-no-items"),
      "Não foi possível enviar o pedido. Confira os itens.",
    ],
    [
      "too many attempts",
      refuses(429),
      "Muitas tentativas de envio. Aguarde um minuto e tente de novo.",
    ],
    [
      "a stale check",
      refuses(409, "order-submission-stale"),
      "O pedido mudou durante a conferência. Confira e envie de novo.",
    ],
    [
      "no longer a draft",
      refuses(409, "order-not-draft"),
      "O pedido mudou. Confira o status atual.",
    ],
  ])("explains %s without sending again", async (_name, answer, text) => {
    const api = serve();
    api.answers.push(answer);
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));

    expect(await screen.findByText(text)).toBeVisible();
    expect(alerts()).toContain(text);
    expect(api.posts).toHaveLength(1);
  });

  it("explains an order that cannot be retried", async () => {
    const api = serve(detail({ status: "SEND_ERROR" }));
    api.answers.push(refuses(409, "order-not-retryable"));
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Tentar de novo"));

    expect(
      await screen.findByText("O pedido mudou. Confira o status atual."),
    ).toBeVisible();
    expect(api.posts).toHaveLength(1);
  });
});

describe("T10 who controls sending", () => {
  const outsiders = [
    ["a manager", "MANAGER", {}],
    ["a finance user", "FINANCE", {}],
    ["a seller without credit", "SELLER", { credit: null }],
    ["a seller who is not the owner", "SELLER", { isOwner: false }],
  ] as const;

  it.each(
    outsiders.flatMap((entry) =>
      (["DRAFT", "SEND_ERROR"] as const).map(
        (status) => [...entry, status] as const,
      ),
    ),
  )("gives %s no control on a %s", async (_name, role, extra, status) => {
    const api = serve(detail({ ...extra, status }));
    renderOrder(role);
    await loaded();

    expect(button("Enviar ao ERP")).not.toBeInTheDocument();
    expect(button("Tentar de novo")).not.toBeInTheDocument();
    expect(api.posts).toEqual([]);
  });

  it.each([
    ["marked as the owner", { isOwner: true }],
    ["without the owner flag", {}],
  ])("gives a seller %s the send button", async (_name, extra) => {
    serve(detail(extra));
    renderOrder();

    expect(await findButton("Enviar ao ERP")).toBeVisible();
  });

  it("does not open the editor for a seller who is not the owner", async () => {
    const api = serve(detail({ isOwner: false }));
    renderOrder();
    await loaded();

    expect(
      screen.queryByRole("heading", { name: "Pedido em montagem" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Quantidade de P00012"),
    ).not.toBeInTheDocument();
    expect(button(removeItem)).not.toBeInTheDocument();
    expect(api.posts).toEqual([]);
  });

  it("explains a refused permission without server text", async () => {
    const api = serve();
    api.answers.push(refuses(403));
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));

    expect(
      await screen.findByText("Você não pode enviar este pedido."),
    ).toBeVisible();
    expect(pageText()).not.toContain("Server detail.");
  });
});

const unavailable =
  "O envio pelo portal está indisponível agora e nada foi enviado. Tente mais tarde ou envie o pedido pelo canal de sempre.";

describe("T12 uncertain and unavailable answers", () => {
  it.each([
    ["a network error", () => HttpResponse.error(), uncertain],
    ["500", refuses(500), uncertain],
    ["502", refuses(502), uncertain],
    ["504", refuses(504), uncertain],
    [
      "a success outside the contract",
      () => HttpResponse.json({ status: "SENT" }),
      uncertain,
    ],
    ["an unavailable send", refuses(503), unavailable],
  ])("locks until a read succeeds after %s", async (_name, answer, text) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const api = serve();
    const held = gate();
    api.answers.push(() => {
      api.holdReads = held.wait;
      return answer();
    });
    const user = fakeTime();
    renderOrder();

    await user.click(await findButton("Enviar ao ERP"));

    expect(await screen.findByText(text)).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);

    await act(async () => held.open());

    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    await pass(300_000);
    expect(api.posts).toHaveLength(1);
  });

  it("waits 90 seconds before giving up on an answer", async () => {
    const api = serve();
    api.answers.push(() => new Promise<Response>(() => undefined));
    const user = fakeTime();
    renderOrder();
    await user.click(await findButton("Enviar ao ERP"));

    await pass(89_000);
    expect(screen.getByText("Enviando…")).toBeVisible();
    await pass(2_000);

    expect(await screen.findByText(uncertain)).toBeVisible();
    expect(api.posts).toHaveLength(1);
  });

  it("gives up at 90 seconds on an answer whose body stalls", async () => {
    const api = serve();
    const held = gate();
    api.answers.push(() => {
      api.holdReads = held.wait;
      const stalled = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"status":"SE'));
        },
      });
      return new HttpResponse(stalled, {
        headers: { "Content-Type": "application/json" },
      });
    });
    const user = fakeTime();
    renderOrder();
    await user.click(await findButton("Enviar ao ERP"));

    await pass(89_000);
    expect(screen.getByText("Enviando…")).toBeVisible();
    await pass(2_000);

    expect(await screen.findByText(uncertain)).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);
    expect(usable(removeItem)).toBe(false);
    await pass(30_000);
    expect(usable("Enviar ao ERP")).toBe(false);

    await act(async () => held.open());
    await user.click(screen.getByRole("button", { name: "Atualizar status" }));

    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    await pass(300_000);
    expect(api.posts).toHaveLength(1);
  });

  it("never keeps an offline click to send later", async () => {
    const api = serve();
    api.answers.push(() => HttpResponse.error());
    const user = fakeTime();
    renderOrder();
    const send = await findButton("Enviar ao ERP");
    act(() => onlineManager.setOnline(false));

    await user.click(send);

    expect(await screen.findByText(uncertain)).toBeVisible();
    expect(api.posts).toHaveLength(1);
    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    await pass(300_000);
    expect(api.posts).toHaveLength(1);
  });
});

describe("T14 error bodies stay private", () => {
  const marker = "SENTINEL-7f3a";
  const marked = { title: marker, detail: marker, message: marker, x: marker };

  const generic = "Não foi possível enviar o pedido.";

  it.each([
    ["an unknown conflict", refuses(409, "something-new", marked), generic, 1],
    [
      "an unknown reason",
      refuses(409, "order-submit-blocked", {
        ...marked,
        reasons: [marker],
        credit: figures,
      }),
      generic,
      1,
    ],
    [
      "changed prices without a quote",
      refuses(409, "order-prices-changed", {
        ...marked,
        items: [],
        newTotalCents: 0,
      }),
      generic,
      1,
    ],
    ["a server failure", refuses(500, undefined, marked), uncertain, 0],
    [
      "a success outside the contract",
      () => HttpResponse.json(marked),
      uncertain,
      1,
    ],
  ])("after %s", async (_name, answer, text, reports) => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map(
      (method) => vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    const reported: unknown[][] = [];
    const restore = setErrorReporter((...args) => {
      reported.push(args);
    });
    const api = serve();
    api.answers.push(answer);
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));
    expect(await screen.findByText(text)).toBeVisible();
    restore();

    expect(reported).toHaveLength(reports);
    for (const [error, context] of reported as [Error, unknown][]) {
      expect(error.message).toMatch(
        /^Order send failed with an unexpected response \(status \d{3}\)\.$/,
      );
      expect(error.cause).toBeUndefined();
      expect(context).toBeUndefined();
    }
    expect(pageText()).not.toContain(marker);
    const printed = spies.flatMap((spy) => spy.mock.calls);
    expect(
      printed.flat().map((value) => String(value) + JSON.stringify(value)),
    ).not.toContainEqual(expect.stringContaining(marker));
  });
});

describe("T18 a refused retry", () => {
  it.each(customerReasons)(
    "explains %s without figures",
    async (reason, text) => {
      const api = serve(detail({ status: "SEND_ERROR" }));
      api.answers.push(
        refuses(409, "customer-not-eligible", { reasons: [reason] }),
      );
      renderOrder();
      const user = userEvent.setup();

      await user.click(await findButton("Tentar de novo"));

      expect(
        await screen.findByText("Não dá para reenviar agora"),
      ).toBeVisible();
      expect(screen.getByText(text)).toBeVisible();
      expect(alerts()).toContain(text);
      expect(alerts()).not.toContain("R$");
      expect(alerts()).toContain("Erro de envio");
      await waitFor(() => expect(usable("Tentar de novo")).toBe(true));
    },
  );

  it("asks to wait when the failure is too recent", async () => {
    const api = serve(detail({ status: "SEND_ERROR" }));
    api.answers.push(refuses(409, "order-being-sent"));
    const user = fakeTime();
    renderOrder();

    await user.click(await findButton("Tentar de novo"));

    expect(
      await screen.findByText(
        "O envio acabou de falhar. Aguarde cerca de 30 segundos e tente de novo.",
      ),
    ).toBeVisible();
    await waitFor(() => expect(usable("Tentar de novo")).toBe(true));
    await pass(300_000);
    expect(api.posts).toHaveLength(1);
  });
});

describe("T19 prices applied by the ERP", () => {
  it.each([true, false])(
    "says the values changed only when they did (%s)",
    async (valuesChanged) => {
      const api = serve();
      api.answers.push(
        accepts(api, { valuesChanged, read: { totalCents: 77_600 } }),
      );
      renderOrder();
      const user = userEvent.setup();

      await user.click(await findButton("Enviar ao ERP"));

      await screen.findByText(sentText);
      // The order card shows the total as a label and a figure (S3-45 polish).
      await waitFor(() =>
        expect(
          screen.getByText("Total", { selector: "span" }).parentElement,
        ).toHaveTextContent("TotalR$ 776,00"),
      );
      expect(screen.queryByText(changedValuesText) !== null).toBe(
        valuesChanged,
      );
      if (valuesChanged) expect(alerts()).toContain(changedValuesText);
    },
  );
});

const dirtyText =
  "Aguarde salvar ou corrija as quantidades alteradas antes de enviar.";
const tooLong = "O envio está demorando mais que o esperado.";
const staleRead = "Não foi possível atualizar o status.";

/** Lets time pass in small steps, so each read can be answered in between. */
async function elapse(ms: number) {
  for (let passed = 0; passed < ms; passed += 1000) await pass(1000);
}

async function typeQuantity(
  user: ReturnType<typeof userEvent.setup>,
  value: string,
) {
  const field = screen.getByLabelText("Quantidade de P00012");
  await user.clear(field);
  await user.type(field, value);
}

describe("T04 locks before sending", () => {
  it("asks for an item on an empty draft", async () => {
    serve(detail({ items: [], totalCents: 0 }));
    renderOrder();
    await findButton("Enviar ao ERP");

    expect(screen.getByText("Adicione um item para enviar.")).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);
  });

  it("stays locked while a replacement is saving or unconfirmed", async () => {
    const api = serve();
    const saved = gate();
    const reread = gate();
    server.use(
      http.put(`${endpoint}/items`, async () => {
        await saved.wait;
        api.holdReads = reread.wait;
        return HttpResponse.error();
      }),
    );
    renderOrder();
    const user = userEvent.setup();
    await findButton("Enviar ao ERP");

    await user.click(screen.getByRole("button", { name: removeItem }));
    expect(usable("Enviar ao ERP")).toBe(false);
    await act(async () => saved.open());
    await screen.findByText("Conferindo o rascunho salvo…");
    expect(usable("Enviar ao ERP")).toBe(false);

    await act(async () => reread.open());
    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    expect(api.posts).toEqual([]);
  });

  it("locks while a typed 60 waits to be saved over a saved 40", async () => {
    const api = serve();
    const user = fakeTime();
    renderOrder();
    await findButton("Enviar ao ERP");

    await typeQuantity(user, "60");

    expect(screen.getByText(dirtyText)).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);
    await user.click(screen.getByRole("button", { name: "Enviar ao ERP" }));
    expect(api.posts).toEqual([]);

    await pass(600);

    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    expect(screen.queryByText(dirtyText)).not.toBeInTheDocument();
    expect(api.order.items[0]?.quantity).toBe(60);
    expect(api.posts).toEqual([]);
  });

  it("keeps sending on after a saved change, whose answer has no flag", async () => {
    const api = serve();
    const user = userEvent.setup();
    renderOrder();
    await findButton("Enviar ao ERP");
    const reads = api.reads;

    await user.click(screen.getByRole("button", { name: removeItem }));

    await waitFor(() => expect(api.order.items).toEqual([]));
    await screen.findByText("Adicione um item para enviar.");
    expect(button("Enviar ao ERP")).toBeInTheDocument();
    expect(api.reads).toBe(reads);
  });

  it("keeps the lock on a 0 until the field is corrected", async () => {
    const api = serve();
    const user = fakeTime();
    renderOrder();
    await findButton("Enviar ao ERP");

    await typeQuantity(user, "0");
    await pass(600);

    expect(screen.getByText(dirtyText)).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);
    expect(api.order.items[0]?.quantity).toBe(40);

    await typeQuantity(user, "40");

    expect(screen.queryByText(dirtyText)).not.toBeInTheDocument();
    expect(usable("Enviar ao ERP")).toBe(true);
  });

  it("keeps the lock while a 7 typed during the save of a 5 waits", async () => {
    const api = serve();
    const saved = gate();
    const puts: number[] = [];
    server.use(
      http.put(`${endpoint}/items`, async ({ request }) => {
        const { items } = (await request.json()) as {
          items: { quantity: number }[];
        };
        const quantity = items[0]?.quantity ?? 0;
        puts.push(quantity);
        if (puts.length === 1) await saved.wait;
        api.order = detail({
          items: [
            {
              ...line,
              quantity,
              subtotalCents: quantity * line.unitPriceCents,
            },
          ],
          totalCents: quantity * line.unitPriceCents,
        });
        return HttpResponse.json(api.order);
      }),
    );
    const user = fakeTime();
    renderOrder();
    await findButton("Enviar ao ERP");

    await typeQuantity(user, "5");
    await pass(600);
    await waitFor(() => expect(puts).toEqual([5]));
    await typeQuantity(user, "7");
    await pass(600);
    await act(async () => saved.open());

    await waitFor(() => expect(puts).toEqual([5, 7]));
    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    expect(screen.getByLabelText("Quantidade de P00012")).toHaveValue(7);
    expect(api.posts).toEqual([]);
  });

  it("does not lock after Enter in an unchanged field", async () => {
    serve();
    const user = userEvent.setup();
    renderOrder();
    await findButton("Enviar ao ERP");

    await user.type(screen.getByLabelText("Quantidade de P00012"), "{Enter}");

    expect(usable("Enviar ao ERP")).toBe(true);
    expect(screen.queryByText(dirtyText)).not.toBeInTheDocument();
  });

  it("unlocks when a refused save puts the saved quantity back", async () => {
    serve();
    server.use(
      http.put(
        `${endpoint}/items`,
        refuses(422, "product-not-available", { productCodes: ["P00012"] }),
      ),
    );
    const user = fakeTime();
    renderOrder();
    await findButton("Enviar ao ERP");
    await typeQuantity(user, "60");

    await pass(600);

    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    expect(screen.queryByText(dirtyText)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade de P00012")).toHaveValue(40);
  });

  it("forgets the field of a removed line", async () => {
    serve();
    const user = userEvent.setup();
    renderOrder();
    await findButton("Enviar ao ERP");
    await typeQuantity(user, "0");

    await user.click(screen.getByRole("button", { name: removeItem }));

    expect(
      await screen.findByText("Adicione um item para enviar."),
    ).toBeVisible();
    expect(screen.queryByText(dirtyText)).not.toBeInTheDocument();
  });

  it("locks the price confirmation too", async () => {
    const api = serve();
    api.answers.push(priceConflict("quote-1"));
    const user = fakeTime();
    renderOrder();
    await user.click(await findButton("Enviar ao ERP"));
    await findButton("Confirmar preços e enviar");

    await typeQuantity(user, "60");

    expect(screen.getByText(dirtyText)).toBeVisible();
    expect(usable("Confirmar preços e enviar")).toBe(false);
    expect(api.posts).toHaveLength(1);
  });
});

describe("leaving with a quantity not saved yet", () => {
  const leaving = "Ainda estamos salvando o pedido.";
  const notSaved = "Uma quantidade alterada ainda não foi salva.";

  it("waits for the save and then leaves", async () => {
    const api = serve();
    const saved = gate();
    server.use(
      http.put(`${endpoint}/items`, async () => {
        await saved.wait;
        api.order = detail({
          items: [{ ...line, quantity: 60, subtotalCents: 60 * 1890 }],
          totalCents: 60 * 1890,
        });
        return HttpResponse.json(api.order);
      }),
    );
    const user = fakeTime();
    const { router } = renderOrder();
    await findButton("Enviar ao ERP");
    await typeQuantity(user, "60");
    await pass(600);

    await act(() => router.navigate("/pedidos"));

    expect(router.state.location.pathname).toBe(`/pedidos/${id}`);
    expect(screen.getByText(leaving)).toBeVisible();
    await act(async () => saved.open());
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/pedidos"),
    );
    expect(api.order.items[0]?.quantity).toBe(60);
  });

  it("lets the seller stay or leave without saving", async () => {
    serve();
    const user = userEvent.setup();
    const { router } = renderOrder();
    await findButton("Enviar ao ERP");
    await typeQuantity(user, "0");

    await act(() => router.navigate("/pedidos"));
    expect(screen.getByText(notSaved)).toBeVisible();
    expect(screen.queryByText(leaving)).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Continuar no pedido" }),
    );
    expect(router.state.location.pathname).toBe(`/pedidos/${id}`);
    expect(screen.queryByText(notSaved)).not.toBeInTheDocument();

    await act(() => router.navigate("/pedidos"));
    await user.click(screen.getByRole("button", { name: "Sair sem salvar" }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/pedidos"),
    );
  });

  it("leaves at once with nothing to save", async () => {
    serve();
    const { router } = renderOrder();
    await findButton("Enviar ao ERP");

    await act(() => router.navigate("/pedidos"));

    expect(router.state.location.pathname).toBe("/pedidos");
  });
});

describe("T11 following an order that is being sent", () => {
  it.each([
    ["with its number", { erpOrderNumber: 70001 }, sentText],
    ["without a number", {}, "Enviado ao ERP"],
  ])(
    "reads a sending order every 5 seconds until it is sent %s",
    async (_name, sent, text) => {
      const api = serve(detail({ status: "SENDING" }));
      fakeTime();
      renderOrder();
      expect(await screen.findByText("Enviando…")).toBeVisible();
      expect(usable("Enviar ao ERP")).toBe(false);

      const reads = api.reads;
      await pass(5_000);
      await waitFor(() => expect(api.reads).toBe(reads + 1));
      api.order = { ...api.order, status: "SENT", ...sent };
      await pass(5_000);

      await waitFor(() =>
        expect(
          screen.getAllByRole("status").map((status) => status.textContent),
        ).toContainEqual(expect.stringContaining(text)),
      );
      const settled = api.reads;
      await elapse(20_000);
      expect(api.reads).toBe(settled);
      expect(api.posts).toEqual([]);
    },
  );

  it("keeps reading in a hidden tab", async () => {
    const api = serve(detail({ status: "SENDING" }));
    fakeTime();
    renderOrder();
    await screen.findByText("Enviando…");
    act(() => focusManager.setFocused(false));

    const reads = api.reads;
    await elapse(10_000);

    expect(api.reads).toBeGreaterThanOrEqual(reads + 2);
  });

  async function alreadyBeingSent(
    api: Api,
    answer: () => Response = refuses(409, "order-being-sent"),
  ) {
    api.answers.push(answer);
    const user = fakeTime();
    renderOrder();
    await user.click(await findButton("Enviar ao ERP"));
    return user;
  }

  function expectFollowing() {
    expect(screen.getByText("Enviando…")).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);
    expect(usable(removeItem)).toBe(false);
    expect(usable("Tentar de novo")).toBe(false);
  }

  it("trusts the server over a draft that is already being sent", async () => {
    const api = serve();
    await alreadyBeingSent(api);
    await screen.findByText("Enviando…");
    await pass(100);
    expectFollowing();

    const reads = api.reads;
    await pass(5_000);
    await waitFor(() => expect(api.reads).toBe(reads + 1));
    expectFollowing();
    api.order = { ...api.order, status: "SENDING" };
    await pass(5_000);
    expect(screen.getByText("Enviando…")).toBeVisible();
    api.order = { ...api.order, status: "SENT", erpOrderNumber: 70001 };
    await pass(5_000);

    expect(await screen.findByText(sentText)).toBeVisible();
    const settled = api.reads;
    await elapse(20_000);
    expect(api.reads).toBe(settled);
    expect(api.posts).toHaveLength(1);
  });

  it("gives up on a draft that never moves, and a new read releases it", async () => {
    const api = serve();
    const user = await alreadyBeingSent(api);
    await screen.findByText("Enviando…");

    await elapse(127_000);

    expect(screen.getByText(tooLong)).toBeVisible();
    expect(screen.queryByText("Enviando…")).not.toBeInTheDocument();
    expect(button("Tentar de novo")).not.toBeInTheDocument();
    expect(usable("Enviar ao ERP")).toBe(false);
    const settled = api.reads;
    await elapse(20_000);
    expect(api.reads).toBe(settled);

    await user.click(screen.getByRole("button", { name: "Atualizar status" }));

    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    expect(screen.queryByText(tooLong)).not.toBeInTheDocument();
    expect(api.posts).toHaveLength(1);
  });

  it("releases at once on a draft with a new refusal", async () => {
    const api = serve();
    const reason = "O ERP recusou o produto P00099.";
    await alreadyBeingSent(
      api,
      after(
        api,
        { history: [created, change("SENDING", "DRAFT", reason)] },
        refuses(409, "order-being-sent"),
      ),
    );

    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));

    expect(pageText()).toContain(`Última recusa do ERP: ${reason}`);
    const settled = api.reads;
    await elapse(20_000);
    expect(api.reads).toBe(settled);
  });

  it("releases when a send it saw running falls back to draft", async () => {
    const api = serve();
    await alreadyBeingSent(
      api,
      after(api, { status: "SENDING" }, refuses(409, "order-being-sent")),
    );
    await screen.findByText("Enviando…");
    await pass(100);

    api.order = { ...api.order, status: "DRAFT" };
    await pass(5_000);

    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    const settled = api.reads;
    await elapse(20_000);
    expect(api.reads).toBe(settled);
    expect(api.posts).toHaveLength(1);
  });
  describe("across leaving and reloading the tab", () => {
    const memoryKey = "distrilux-order-sends";

    async function beingSentOn(api: Api) {
      api.answers.push(refuses(409, "order-being-sent"));
      const user = fakeTime();
      const page = renderOrder();
      await user.click(await findButton("Enviar ao ERP"));
      await screen.findByText("Enviando…");
      await pass(100);
      return { user, page };
    }

    async function heldOn(api: Api) {
      api.answers.push(() => new Promise<Response>(() => undefined));
      const user = fakeTime();
      const page = renderOrder();
      await user.click(await findButton("Enviar ao ERP"));
      await screen.findByText("Enviando…");
      return { user, page };
    }

    async function settlesAsSent(api: Api) {
      const reads = api.reads;
      await pass(5_000);
      await waitFor(() => expect(api.reads).toBeGreaterThan(reads));
      expectFollowing();
      api.order = { ...api.order, status: "SENDING" };
      await pass(5_000);
      expect(screen.getByText("Enviando…")).toBeVisible();
      api.order = { ...api.order, status: "SENT", erpOrderNumber: 70001 };
      await pass(5_000);
      expect(await screen.findByText(sentText)).toBeVisible();
      const settled = api.reads;
      await elapse(20_000);
      expect(api.reads).toBe(settled);
      expect(api.posts).toHaveLength(1);
      expect(sessionStorage.getItem(memoryKey)).toBeNull();
    }

    it("keeps following after the seller leaves and returns", async () => {
      const api = serve();
      const { page } = await beingSentOn(api);

      await leaveAndReturn(page.router);
      await loaded();

      expectFollowing();
      await settlesAsSent(api);
    });

    it("keeps following after a reload, for 125 seconds from the answer", async () => {
      const api = serve();
      const { user, page } = await beingSentOn(api);
      await elapse(60_000);

      page.reload();
      await loaded();

      expectFollowing();
      await elapse(59_000);
      expectFollowing();
      await elapse(8_000);
      expect(screen.getByText(tooLong)).toBeVisible();
      expect(button("Tentar de novo")).not.toBeInTheDocument();
      expect(usable("Enviar ao ERP")).toBe(false);
      expect(usable(removeItem)).toBe(false);
      const settled = api.reads;
      await elapse(20_000);
      expect(api.reads).toBe(settled);

      await user.click(
        screen.getByRole("button", { name: "Atualizar status" }),
      );

      await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
      expect(screen.queryByText(tooLong)).not.toBeInTheDocument();
      await pass(300_000);
      expect(api.posts).toHaveLength(1);
    });

    it("keeps the lock after a reload while the server checks the send", async () => {
      const api = serve();
      const { page } = await heldOn(api);

      page.reload();
      await loaded();

      expectFollowing();
      await settlesAsSent(api);
    });

    it("gives up on a send that never shows, without sending again", async () => {
      const api = serve();
      const { user, page } = await heldOn(api);
      await pass(2_000);

      page.reload();
      await loaded();
      expectFollowing();
      await elapse(127_000);

      expect(screen.getByText(tooLong)).toBeVisible();
      expect(usable("Enviar ao ERP")).toBe(false);
      await user.click(
        screen.getByRole("button", { name: "Atualizar status" }),
      );
      await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
      await pass(300_000);
      expect(api.posts).toHaveLength(1);
      expect(sessionStorage.getItem(memoryKey)).toBeNull();
    });

    it("keeps the lock when an uncertain answer arrives after leaving and returning", async () => {
      const api = serve();
      const answered = gate();
      const held = gate();
      api.answers.push(async () => {
        await answered.wait;
        api.holdReads = held.wait;
        return refuses(500)();
      });
      const user = fakeTime();
      const { router } = renderOrder();
      await user.click(await findButton("Enviar ao ERP"));
      await screen.findByText("Enviando…");
      await leaveAndReturn(router);
      await loaded();
      expect(screen.getByText("Enviando…")).toBeVisible();

      await act(async () => answered.open());
      await pass(1_000);

      expect(screen.queryByText("Enviando…")).not.toBeInTheDocument();
      expect(usable("Enviar ao ERP")).toBe(false);
      expect(usable(removeItem)).toBe(false);
      await act(async () => held.open());
      await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
      await pass(300_000);
      expect(api.posts).toHaveLength(1);
    });

    it("keeps a retry locked after a reload while the server checks it", async () => {
      const api = serve(detail({ status: "SEND_ERROR" }));
      api.answers.push(() => new Promise<Response>(() => undefined));
      const user = fakeTime();
      const page = renderOrder();
      await user.click(await findButton("Tentar de novo"));
      await screen.findByText("Enviando…");

      page.reload();
      await loaded();

      expect(screen.getByText("Enviando…")).toBeVisible();
      expect(button("Tentar de novo")).not.toBeInTheDocument();
      await elapse(10_000);
      expect(button("Tentar de novo")).not.toBeInTheDocument();
      const moved: Record<string, unknown> = {
        status: "SENDING",
        history: [created, change("SEND_ERROR", "SENDING", null)],
      };
      api.order = { ...api.order, ...moved };
      await pass(5_000);
      api.order = { ...api.order, status: "SENT", erpOrderNumber: 70001 };
      await pass(5_000);
      expect(await screen.findByText(sentText)).toBeVisible();
      await pass(300_000);
      expect(api.posts).toHaveLength(1);
    });

    it("bounds the follow-up when the device clock went back before a reload", async () => {
      const api = serve();
      const { page } = await beingSentOn(api);
      vi.setSystemTime(Date.now() - 600_000);

      page.reload();
      await loaded();
      expectFollowing();
      await elapse(127_000);

      expect(screen.getByText(tooLong)).toBeVisible();
      expect(api.posts).toHaveLength(1);
    });

    it("keeps only the order, the user and the time in the tab", async () => {
      const api = serve();
      await beingSentOn(api);

      const kept = sessionStorage.getItem(memoryKey) ?? "";
      expect(JSON.parse(kept)).toEqual({
        [id]: { userId: sellerId, since: expect.any(Number) as number },
      });
      for (const text of [
        "Elétrica Suape",
        "C0007",
        "P00012",
        "order-being-sent",
      ])
        expect(kept).not.toContain(text);
      expect(Object.keys(sessionStorage).sort()).toEqual(
        ["distrilux-session-token", memoryKey].sort(),
      );
    });

    it("ignores a send another user left in the tab", async () => {
      const api = serve();
      const { page } = await beingSentOn(api);

      page.reload("8a1d2c3b-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
      await loaded();

      await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
      expect(screen.queryByText("Enviando…")).not.toBeInTheDocument();
      expect(api.posts).toHaveLength(1);
    });

    it("forgets a follow-up whose time ran out while the seller was away", async () => {
      const api = serve();
      const { page } = await beingSentOn(api);
      await act(() => page.router.navigate("/pedidos"));
      await elapse(130_000);

      await act(() => page.router.navigate(`/pedidos/${id}`));
      await loaded();

      await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
      expect(screen.queryByText(tooLong)).not.toBeInTheDocument();
      expect(sessionStorage.getItem(memoryKey)).toBeNull();
      expect(api.posts).toHaveLength(1);
    });
  });
});

describe("T13 sending for too long", () => {
  async function stuck(
    role: "SELLER" | "MANAGER" | "FINANCE" = "SELLER",
    extra: Record<string, unknown> = {},
  ) {
    const api = serve(detail({ ...extra, status: "SENDING" }));
    const user = fakeTime();
    renderOrder(role);
    await screen.findByRole("heading", { name: "Histórico" });
    await elapse(127_000);
    return { api, user };
  }

  it("counts the wait from when the send started", async () => {
    const api = serve(
      detail({
        status: "SENDING",
        history: [
          created,
          {
            ...change("DRAFT", "SENDING", null),
            changedAt: "2026-12-04T11:00:00-03:00",
          },
        ],
      }),
    );
    fakeTime();
    vi.setSystemTime(new Date("2026-12-04T11:05:00-03:00"));
    renderOrder();

    expect(await screen.findByText(tooLong)).toBeVisible();
    expect(usable("Tentar de novo")).toBe(true);
    const settled = api.reads;
    await elapse(20_000);
    expect(api.reads).toBe(settled);
    expect(api.posts).toEqual([]);
  });

  it("stops reading and offers a read and a manual retry", async () => {
    const { api, user } = await stuck();

    expect(screen.getByText(tooLong)).toBeVisible();
    expect(usable("Atualizar status")).toBe(true);
    expect(usable("Tentar de novo")).toBe(true);
    const settled = api.reads;
    await elapse(20_000);
    expect(api.reads).toBe(settled);
    expect(api.posts).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Atualizar status" }));
    await waitFor(() => expect(api.reads).toBe(settled + 1));
    expect(api.posts).toEqual([]);
  });

  it("follows again when the manual retry finds it being sent", async () => {
    const { api, user } = await stuck();
    api.answers.push(refuses(409, "order-being-sent"));

    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

    await screen.findByText("Enviando…");
    await pass(100);
    expect(screen.queryByText(tooLong)).not.toBeInTheDocument();
    const reads = api.reads;
    await pass(5_000);
    await waitFor(() => expect(api.reads).toBe(reads + 1));
    expect(api.posts).toEqual([{ action: "retry", quote: null, body: "" }]);
  });

  it.each([
    ["a manager", "MANAGER", {}],
    ["a finance user", "FINANCE", {}],
    ["a seller without credit", "SELLER", { credit: null }],
    ["a seller who is not the owner", "SELLER", { isOwner: false }],
  ] as const)("T10 offers %s only the read", async (_name, role, extra) => {
    const { api } = await stuck(role, extra);

    expect(screen.getByText(tooLong)).toBeVisible();
    expect(usable("Atualizar status")).toBe(true);
    expect(button("Tentar de novo")).not.toBeInTheDocument();
    expect(button("Enviar ao ERP")).not.toBeInTheDocument();
    expect(api.posts).toEqual([]);
  });

  it.each([
    ["500", refuses(500)],
    ["429", refuses(429)],
    ["a network error", () => HttpResponse.error()],
  ])("keeps the order and keeps reading after %s", async (_name, failure) => {
    const api = serve(detail({ status: "SENDING" }));
    fakeTime();
    renderOrder();
    await screen.findByText("Enviando…");

    api.failRead = failure;
    await elapse(6_000);

    expect(screen.getByText(staleRead)).toBeVisible();
    expect(screen.getByText("Elétrica Suape", { exact: false })).toBeVisible();
    expect(usable("Atualizar status")).toBe(true);
    const reads = api.reads;
    await elapse(10_000);
    expect(api.reads).toBeGreaterThan(reads);

    api.failRead = null;
    await elapse(6_000);
    expect(screen.queryByText(staleRead)).not.toBeInTheDocument();
  });

  it.each([
    ["403", refuses(403)],
    ["a response outside the contract", () => HttpResponse.json({})],
  ])("hides the order after %s", async (_name, failure) => {
    const api = serve(detail({ status: "SENDING" }));
    fakeTime();
    renderOrder();
    await screen.findByText("Enviando…");

    api.failRead = failure;
    await elapse(6_000);

    await waitFor(() => expect(pageText()).not.toContain("Elétrica Suape"));
  });

  it("T12 keeps the order when the read after a send fails", async () => {
    const api = serve();
    api.answers.push(() => {
      api.failRead = refuses(500);
      return HttpResponse.error();
    });
    const user = fakeTime();
    renderOrder();
    await user.click(await findButton("Enviar ao ERP"));

    expect(await screen.findByText(staleRead)).toBeVisible();
    expect(screen.getByText(uncertain)).toBeVisible();
    expect(usable("Enviar ao ERP")).toBe(false);

    api.failRead = null;
    await user.click(screen.getByRole("button", { name: "Atualizar status" }));

    await waitFor(() => expect(usable("Enviar ao ERP")).toBe(true));
    expect(screen.queryByText(staleRead)).not.toBeInTheDocument();
    expect(api.posts).toHaveLength(1);
  });
});
