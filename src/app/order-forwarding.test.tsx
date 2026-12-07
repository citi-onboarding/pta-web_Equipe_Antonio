import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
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
const sellerId = "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70";

const line = {
  productCode: "P00012",
  description: "Cabo de teste",
  unit: "UN",
  quantity: 40,
  unitPriceCents: 67_000,
  subtotalCents: 2_680_000,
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
    changedBy:
      toStatus === "REJECTED"
        ? { name: null, role: "FINANCE" }
        : created.changedBy,
    changedAt: "2026-12-04T11:00:00-03:00",
    note,
  };
}

function detail(overrides: Record<string, unknown> = {}) {
  return {
    id,
    status: "CREDIT_BLOCKED",
    customer: { code: "C0007", companyName: "Elétrica Suape" },
    items: [line],
    totalCents: 2_680_000,
    credit: { availableCents: 2_500_000, exceedsCents: 180_000 },
    history: [created, change("DRAFT", "CREDIT_BLOCKED", null)],
    submissionEnabled: true,
    ...overrides,
  };
}

type Posted = { action: string; body: string };

function serve(initial: Record<string, unknown> = detail()) {
  const api = {
    order: initial,
    posts: [] as Posted[],
    reads: 0,
    answers: [] as Array<() => Response | Promise<Response>>,
  };
  server.use(
    http.get(endpoint, () => {
      api.reads += 1;
      return HttpResponse.json(api.order);
    }),
    http.post(`${endpoint}/:action`, async ({ request, params }) => {
      api.posts.push({
        action: String(params.action),
        body: await request.text(),
      });
      const answer = api.answers.shift();
      return answer ? answer() : HttpResponse.error();
    }),
    http.get(`${origin}/api/v1/orders`, () =>
      HttpResponse.json({ orders: [], page: 1, totalPages: 0 }),
    ),
  );
  return api;
}

type Api = ReturnType<typeof serve>;

/** The server accepts the forward: the next read shows the order waiting. */
function accepts(api: Api) {
  return () => {
    api.order = {
      ...api.order,
      status: "AWAITING_FINANCE",
      history: [
        ...(api.order.history as unknown[]),
        change("CREDIT_BLOCKED", "AWAITING_FINANCE", "justificativa"),
      ],
    };
    return HttpResponse.json({ status: "AWAITING_FINANCE" });
  };
}

function refuses(
  status: number,
  type?: string,
  extra: Record<string, unknown> = {},
) {
  return () =>
    HttpResponse.json(
      {
        ...(type ? { type: `${problem}${type}` } : {}),
        title: "SERVER-TITLE",
        status,
        detail: "SERVER-DETAIL",
        instance: "/SERVER-INSTANCE",
        ...extra,
      },
      { status },
    );
}

function renderOrder(role: "SELLER" | "MANAGER" | "FINANCE" = "SELLER") {
  const cache = createQueryClient();
  cache.setQueryData(sessionQueryKey, {
    id: sellerId,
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
  const router = createMemoryRouter(portalRoutes, {
    initialEntries: [`/pedidos/${id}`],
  });
  render(
    <QueryClientProvider client={cache}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
}

const forwardButton = "Encaminhar ao financeiro";
const sendButton = "Enviar ao financeiro";
const button = (name: string) => screen.queryByRole("button", { name });
const findButton = (name: string) => screen.findByRole("button", { name });
const loaded = () => screen.findByRole("heading", { name: "Histórico" });
const waitingText = "O financeiro vai aprovar ou recusar este pedido.";

function pageText() {
  return (document.body.textContent ?? "").replace(/\s+/g, " ");
}

function dialogsSpied() {
  return [
    vi.spyOn(window, "alert"),
    vi.spyOn(window, "confirm"),
    vi.spyOn(window, "prompt"),
  ];
}

/** Opens the field and types the text the way a paste would. */
async function fill(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(await findButton(forwardButton));
  const field = await screen.findByRole("textbox", { name: "Justificativa" });
  await user.click(field);
  if (text) await user.paste(text);
  return field;
}

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("T01 forwarding a credit-blocked order", () => {
  it("opens the field in the page and sends the trimmed text once", async () => {
    const dialogs = dialogsSpied();
    const api = serve();
    api.answers.push(accepts(api));
    renderOrder();
    const user = userEvent.setup();

    const field = await fill(user, "  Cliente paga os títulos na sexta  ");
    expect(field).toBeVisible();
    expect(button(forwardButton)).toHaveAttribute("aria-expanded", "true");
    await user.click(await findButton(sendButton));

    const notice = await screen.findByText(waitingText);
    expect(notice.closest('[role="status"]')).toHaveTextContent(
      "Aguardando financeiro",
    );
    expect(api.posts).toHaveLength(1);
    expect(api.posts[0].action).toBe("forward");
    expect(JSON.parse(api.posts[0].body)).toEqual({
      justification: "Cliente paga os títulos na sexta",
    });
    expect(api.reads).toBeGreaterThanOrEqual(2);
    expect(button(forwardButton)).not.toBeInTheDocument();
    expect(button(sendButton)).not.toBeInTheDocument();
    dialogs.forEach((dialog) => expect(dialog).not.toHaveBeenCalled());
  });

  it("closes the field without sending when the seller cancels", async () => {
    const api = serve();
    renderOrder();
    const user = userEvent.setup();

    await fill(user, "Cliente paga os títulos na sexta");
    await user.click(await findButton("Cancelar"));

    expect(
      screen.queryByRole("textbox", { name: "Justificativa" }),
    ).not.toBeInTheDocument();
    expect(button(forwardButton)).toHaveAttribute("aria-expanded", "false");
    expect(api.posts).toEqual([]);
  });
});

describe("T02 justification length", () => {
  it.each([
    ["ok", "Escreva pelo menos 10 caracteres."],
    ["   ", "Escreva pelo menos 10 caracteres."],
    ["123456789", "Escreva pelo menos 10 caracteres."],
    ["         x         ", "Escreva pelo menos 10 caracteres."],
    ["x".repeat(501), "Use até 500 caracteres."],
  ])("refuses %j with its message and sends nothing", async (text, message) => {
    const api = serve();
    renderOrder();
    const user = userEvent.setup();

    const field = await fill(user, text);
    await user.click(await findButton(sendButton));

    expect(await screen.findByText(message)).toBeVisible();
    expect(field).toHaveAccessibleDescription(expect.stringContaining(message));
    expect(field).toHaveValue(text);
    expect(api.posts).toEqual([]);
  });

  it.each([
    [10, "1234567890"],
    [500, "x".repeat(500)],
  ])("sends a text of %i characters", async (_length, text) => {
    const api = serve();
    api.answers.push(accepts(api));
    renderOrder();
    const user = userEvent.setup();

    await fill(user, text);
    await user.click(await findButton(sendButton));

    await screen.findByText(waitingText);
    expect(api.posts).toHaveLength(1);
    expect(JSON.parse(api.posts[0].body)).toEqual({ justification: text });
  });
});

describe("T03 only a block by the limit can be forwarded", () => {
  it.each([
    "DRAFT",
    "SENDING",
    "SENT",
    "SEND_ERROR",
    "AWAITING_FINANCE",
    "APPROVED",
    "REJECTED",
  ])("offers no control for an order that is %s", async (status) => {
    const api = serve(detail({ status }));
    renderOrder();

    await loaded();
    expect(button(forwardButton)).not.toBeInTheDocument();
    expect(api.posts).toEqual([]);
  });

  it.each([
    [["OVERDUE_RECEIVABLES"]],
    [["CUSTOMER_INACTIVE"]],
    [["CUSTOMER_BLOCKED"]],
    [["CREDIT_LIMIT", "OVERDUE_RECEIVABLES"]],
  ])(
    "offers none after a send blocked for %j: the order stays a draft",
    async (reasons) => {
      const api = serve(detail({ status: "DRAFT" }));
      api.answers.push(
        refuses(409, "order-submit-blocked", {
          reasons,
          credit: {
            availableCents: 2_500_000,
            totalCents: 2_680_000,
            exceedsCents: 180_000,
          },
        }),
      );
      renderOrder();
      const user = userEvent.setup();

      await user.click(await findButton("Enviar ao ERP"));

      await screen.findByText("Envio bloqueado");
      expect(button(forwardButton)).not.toBeInTheDocument();
      expect(api.posts.map((post) => post.action)).toEqual(["submit"]);
    },
  );
});

describe("T04 roles and ownership", () => {
  it.each([
    ["a manager", "MANAGER", {}],
    ["a finance user", "FINANCE", {}],
    ["a seller who is not the owner", "SELLER", { isOwner: false }],
    ["an order without credit information", "SELLER", { credit: null }],
  ] as const)("offers no control to %s", async (_name, role, overrides) => {
    serve(detail(overrides));
    renderOrder(role);

    await loaded();
    expect(button(forwardButton)).not.toBeInTheDocument();
  });

  it("still offers it to the owner when sending is switched off", async () => {
    serve(detail({ submissionEnabled: false }));
    renderOrder();

    expect(await findButton(forwardButton)).toBeVisible();
  });
});

describe("T05 forward errors", () => {
  const uncertain =
    "Não foi possível confirmar o encaminhamento. Confira o status do pedido.";

  it.each([
    [
      "an order that cannot be forwarded",
      refuses(409, "order-not-forwardable"),
      "Este pedido não pode ser encaminhado agora.",
    ],
    [
      "an unknown conflict",
      refuses(409, "something-new"),
      "Não foi possível encaminhar o pedido.",
    ],
    ["a 403", refuses(403), "Você não pode encaminhar este pedido."],
    ["a 404", refuses(404), "Pedido não encontrado."],
    ["a 400", refuses(400), "Confira a justificativa e tente de novo."],
    [
      "a 429",
      refuses(429),
      "Muitos encaminhamentos em pouco tempo. Aguarde um minuto e tente de novo.",
    ],
    ["a 503", refuses(503), uncertain],
    ["a network error", () => HttpResponse.error(), uncertain],
    [
      "a body outside the contract",
      () => HttpResponse.json({ status: "SENT" }),
      uncertain,
    ],
  ])(
    "explains %s without server text and sends once",
    async (_name, answer, message) => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      const api = serve();
      api.answers.push(answer);
      renderOrder();
      const user = userEvent.setup();

      await fill(user, "Cliente paga os títulos na sexta");
      await user.click(await findButton(sendButton));

      const alert = await screen.findByText(message);
      expect(alert.closest('[role="alert"]')).not.toBeNull();
      await waitFor(() => expect(api.reads).toBeGreaterThanOrEqual(2));
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(api.posts).toHaveLength(1);
      expect(pageText()).not.toMatch(/SERVER-/);
      expect(JSON.stringify(logged.mock.calls)).not.toMatch(/SERVER-/);
    },
  );

  it.each([
    [
      "a body outside the contract",
      () => HttpResponse.json({ status: "SENT", detail: "SERVER-DETAIL" }),
      uncertain,
      200,
    ],
    [
      "an unknown conflict",
      refuses(409, "something-new"),
      "Não foi possível encaminhar o pedido.",
      409,
    ],
    ["a 503", refuses(503), uncertain, null],
  ])(
    "reports %s with its status only",
    async (_name, answer, message, status) => {
      const spies = (["log", "info", "warn", "error", "debug"] as const).map(
        (method) =>
          vi.spyOn(console, method).mockImplementation(() => undefined),
      );
      const reported: unknown[][] = [];
      const restore = setErrorReporter((...args) => {
        reported.push(args);
      });
      const api = serve();
      api.answers.push(answer);
      renderOrder();
      const user = userEvent.setup();

      await fill(user, "Cliente paga os títulos na sexta");
      await user.click(await findButton(sendButton));
      expect(await screen.findByText(message)).toBeVisible();
      restore();

      expect(reported).toHaveLength(status === null ? 0 : 1);
      for (const [error, context] of reported as [Error, unknown][]) {
        expect(error.message).toBe(
          `Order forward failed with an unexpected response (status ${status}).`,
        );
        expect(error.cause).toBeUndefined();
        expect(context).toBeUndefined();
      }
      const printed = spies.flatMap((spy) => spy.mock.calls);
      expect(JSON.stringify(printed)).not.toMatch(/SERVER-/);
    },
  );
});

describe("T06 double activation", () => {
  it("sends once on a double click and keeps the button locked", async () => {
    const api = serve();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const done = accepts(api);
    api.answers.push(async () => {
      await held;
      return done();
    });
    renderOrder();
    const user = userEvent.setup();

    await fill(user, "Cliente paga os títulos na sexta");
    await user.dblClick(await findButton(sendButton));

    await waitFor(() => expect(api.posts).toHaveLength(1));
    expect(screen.getByRole("button", { name: sendButton })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    release();
    await screen.findByText(waitingText);
    expect(api.posts).toHaveLength(1);
  });

  it("sends once when Enter is pressed twice", async () => {
    const api = serve();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const done = accepts(api);
    api.answers.push(async () => {
      await held;
      return done();
    });
    renderOrder();
    const user = userEvent.setup();

    await fill(user, "Cliente paga os títulos na sexta");
    (await findButton(sendButton)).focus();
    await user.keyboard("{Enter}{Enter}");

    await waitFor(() => expect(api.posts).toHaveLength(1));
    release();
    await screen.findByText(waitingText);
    expect(api.posts).toHaveLength(1);
  });
});

describe("T22 forwarding after a blocked send on the same page", () => {
  it("leaves only the waiting notice", async () => {
    const api = serve(detail({ status: "DRAFT", history: [created] }));
    api.answers.push(() => {
      api.order = {
        ...api.order,
        status: "CREDIT_BLOCKED",
        history: [
          ...(api.order.history as unknown[]),
          change("DRAFT", "CREDIT_BLOCKED", null),
        ],
      };
      return refuses(409, "order-submit-blocked", {
        reasons: ["CREDIT_LIMIT"],
        credit: {
          availableCents: 2_500_000,
          totalCents: 2_680_000,
          exceedsCents: 180_000,
        },
      })();
    }, accepts(api));
    renderOrder();
    const user = userEvent.setup();

    await user.click(await findButton("Enviar ao ERP"));
    await screen.findByText(/^Bloqueado por crédito: disponível/);
    await fill(user, "Cliente paga os títulos na sexta");
    await user.click(await findButton(sendButton));

    await screen.findByText(waitingText);
    expect(pageText()).not.toContain("Bloqueado por crédito: disponível");
    expect(api.posts.map((post) => post.action)).toEqual(["submit", "forward"]);
  });
});

describe("T16 the finance status is visible to every reader", () => {
  it.each(["SELLER", "MANAGER"] as const)(
    "tells a %s that the order waits for finance",
    async (role) => {
      serve(
        detail({
          status: "AWAITING_FINANCE",
          history: [
            created,
            change("CREDIT_BLOCKED", "AWAITING_FINANCE", "Análise"),
          ],
        }),
      );
      renderOrder(role);

      const notice = await screen.findByText(waitingText);
      expect(notice.closest('[role="status"]')).toHaveTextContent(
        "Aguardando financeiro",
      );
    },
  );

  it.each(
    (["SELLER", "MANAGER"] as const).flatMap((role) => [
      [
        role,
        "Cliente com título vencido há 40 dias",
        "Recusado pelo financeiro: Cliente com título vencido há 40 dias",
      ],
      [
        role,
        "<b>x</b> & motivo",
        "Recusado pelo financeiro: <b>x</b> & motivo",
      ],
      [role, null, "Recusado pelo financeiro."],
    ]),
  )(
    "shows a %s the reason %j of a rejection as plain text",
    async (role, note, text) => {
      serve(
        detail({
          status: "REJECTED",
          history: [
            created,
            change("CREDIT_BLOCKED", "AWAITING_FINANCE", "Análise"),
            change("AWAITING_FINANCE", "REJECTED", note),
          ],
        }),
      );
      renderOrder(role);

      const alert = await screen.findByText(text);
      expect(alert.closest('[role="alert"]')).not.toBeNull();
      expect(document.querySelector("b")).toBeNull();
    },
  );
});
