import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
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
    order: initial as ReturnType<typeof detail>,
    posts: [] as Posted[],
    reads: 0,
    holdReads: null as Promise<void> | null,
    answers: [] as Array<() => Response | Promise<Response>>,
  };
  server.use(
    http.get(endpoint, async () => {
      api.reads += 1;
      if (api.holdReads) await api.holdReads;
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
      return HttpResponse.json(api.order);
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

function renderOrder(
  role: "SELLER" | "MANAGER" | "FINANCE" = "SELLER",
  path = `/pedidos/${id}`,
) {
  const cache = createQueryClient();
  cache.setQueryData(sessionQueryKey, {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    email: "seller@example.test",
    role,
  });
  writeSessionToken("seller-token");
  const clients = {
    publicClient: createApiClient({ baseUrl: origin }),
    protectedClient: createApiClient({
      baseUrl: origin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  };
  const router = createMemoryRouter(portalRoutes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={cache}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return { router };
}

function fakeTime() {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function pass(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

const button = (name: string) => screen.queryByRole("button", { name });
const findButton = (name: string) => screen.findByRole("button", { name });
const loaded = () => screen.findByRole("heading", { name: "Histórico" });

function usable(name: string) {
  const found = button(name);
  return found !== null && found.getAttribute("aria-disabled") !== "true";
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
    expect(usable("Atualizar P00012")).toBe(false);
    expect(usable("Remover P00012")).toBe(false);
    expect(api.posts).toEqual([{ action: "submit", quote: null, body: "" }]);

    const reads = api.reads;
    await act(async () => held.open());

    expect(await screen.findByText(sentText)).toBeVisible();
    await waitFor(() => expect(api.reads).toBeGreaterThan(reads));
    expect(screen.getByRole("heading", { name: "Pedido" })).toBeVisible();
    expect(
      screen.queryByText("Este pedido não está mais em montagem."),
    ).not.toBeInTheDocument();
    expect(button("Remover P00012")).not.toBeInTheDocument();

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
  it("shows the figures of the refusal and no way to send or forward", async () => {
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
        screen.queryByRole("button", { name: /Enviar|Encaminhar/ }),
      ).not.toBeInTheDocument(),
    );
    expect(pageText()).not.toContain("Bloqueado por crédito. Hoje:");
  });

  it.each([
    [
      { availableCents: 2_500_000, exceedsCents: 180_000 },
      "Bloqueado por crédito. Hoje: disponível R$ 25.000,00 · pedido R$ 26.800,00 · passou R$ 1.800,00",
    ],
    [
      { availableCents: 3_000_000, exceedsCents: 0 },
      "Bloqueado por crédito. Hoje: disponível R$ 30.000,00 · pedido R$ 26.800,00",
    ],
  ])("explains a blocked order opened later", async (credit, text) => {
    serve(detail({ status: "CREDIT_BLOCKED", totalCents: 2_680_000, credit }));
    renderOrder();

    expect(await screen.findByText(text)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /Enviar|Encaminhar/ }),
    ).not.toBeInTheDocument();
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
    await user.type(quantity, "50");
    await user.click(screen.getByRole("button", { name: "Atualizar P00012" }));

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
    await waitFor(() => expect(usable("Remover P00012")).toBe(true));

    await user.click(screen.getByRole("button", { name: "Remover P00012" }));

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
    expect(usable("Remover P00012")).toBe(true);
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
  "O envio está indisponível agora. Confira o status antes de tentar de novo.";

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
      await screen.findByText(/Total: R\$ 776,00/);
      expect(screen.queryByText(changedValuesText) !== null).toBe(
        valuesChanged,
      );
      if (valuesChanged) expect(alerts()).toContain(changedValuesText);
    },
  );
});
