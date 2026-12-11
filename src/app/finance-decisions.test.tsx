import { QueryClientProvider } from "@tanstack/react-query";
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
const problem = "https://node-boilerplate.dev/problems/";
const userId = "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70";

function row(index: number) {
  return {
    id: `7f0c3a52-2f1e-4d45-8d3b-6a4a9d7a1e${String(index).padStart(2, "0")}`,
    customer: { code: `C00${index}`, companyName: `Cliente ${index}` },
    seller: "Patrícia Lins",
    totalCents: 2_680_000,
    availableCents: 2_500_000,
    exceedsCents: 180_000,
    creditLimitCents: 10_000_000,
    exceedsBasisPoints: 180 as number | null,
    withinApprovalCeiling: true,
    justification: `Justificativa do pedido ${index}`,
    forwardedAt: "2026-12-06T10:00:00.000Z",
  };
}

type Posted = { id: string; action: string; body: string };
type Api = ReturnType<typeof serve>;

/** The server's queue, its decisions and what each decision answers. */
function serve() {
  const api = {
    orders: [row(1), row(2)],
    posts: [] as Posted[],
    reads: 0,
    failQueueReads: 0,
    holdReads: null as Promise<void> | null,
    answers: [] as Array<() => Response | Promise<Response>>,
  };
  server.use(
    http.get(`${origin}/api/v1/finance-queue`, async () => {
      api.reads += 1;
      if (api.holdReads) await api.holdReads;
      if (api.failQueueReads > 0) {
        api.failQueueReads -= 1;
        return HttpResponse.error();
      }
      return HttpResponse.json({ orders: api.orders });
    }),
    http.post(
      `${origin}/api/v1/orders/:id/:action`,
      async ({ request, params }) => {
        api.posts.push({
          id: String(params.id),
          action: String(params.action),
          body: await request.text(),
        });
        const answer = api.answers.shift();
        return answer ? answer() : HttpResponse.error();
      },
    ),
    http.get(`${origin}/api/v1/orders`, () =>
      HttpResponse.json({ orders: [], page: 1, totalPages: 0 }),
    ),
  );
  return api;
}

function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

const sent = (number = 70003, valuesChanged = false) =>
  HttpResponse.json({ status: "SENT", erpOrderNumber: number, valuesChanged });

/** The decision happened on the server: the order leaves the queue. */
function decided(api: Api, index: number, answer: () => Response) {
  return () => {
    api.orders = api.orders.filter((order) => order.id !== row(index).id);
    return answer();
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

function renderQueue(role: "FINANCE" | "MANAGER" = "FINANCE") {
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
  return { router, cache };
}

const button = (name: string | RegExp) =>
  screen.queryByRole("button", { name });
const findButton = (name: string | RegExp) =>
  screen.findByRole("button", { name });
const approveRow = (index: number) => `Aprovar pedido de Cliente ${index}`;
const rejectRow = (index: number) => `Recusar pedido de Cliente ${index}`;
const authorizedField = "Quem autorizou (opcional)";
const reasonField = "Motivo da recusa";
const reasonNeeded =
  "Escreva o motivo da recusa, com pelo menos 10 caracteres.";

function pageText() {
  return (document.body.textContent ?? "").replace(/\s+/g, " ");
}

function decisionButtons() {
  return screen.getAllByRole("button", {
    name: /^(Aprovar|Recusar|Confirmar aprovação|Confirmar recusa)/,
  });
}

function locked(element: HTMLElement | null) {
  return element?.getAttribute("aria-disabled") === "true";
}

async function paste(
  user: ReturnType<typeof userEvent.setup>,
  field: string,
  text: string,
) {
  const input = await screen.findByRole("textbox", { name: field });
  await user.click(input);
  if (text) await user.paste(text);
  return input;
}

async function openApprove(
  user: ReturnType<typeof userEvent.setup>,
  index = 1,
  text = "",
) {
  await user.click(await findButton(approveRow(index)));
  return paste(user, authorizedField, text);
}

async function openReject(
  user: ReturnType<typeof userEvent.setup>,
  index = 1,
  text = "",
) {
  await user.click(await findButton(rejectRow(index)));
  return paste(user, reasonField, text);
}

function dialogsSpied() {
  return [
    vi.spyOn(window, "alert"),
    vi.spyOn(window, "confirm"),
    vi.spyOn(window, "prompt"),
  ];
}

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("T09 approving", () => {
  it("confirms in the page, sends the trimmed authorizer once and drops the row", async () => {
    const dialogs = dialogsSpied();
    const api = serve();
    api.answers.push(decided(api, 1, () => sent()));
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "  Diretoria – Rafael  ");
    await user.click(await findButton("Confirmar aprovação"));

    const result = await screen.findByText(
      /aprovado e enviado ao ERP · nº 70003/,
    );
    expect(result.closest('[role="status"]')).not.toBeNull();
    expect(screen.getAllByText(/aprovado e enviado ao ERP/)).toHaveLength(1);
    expect(api.posts).toHaveLength(1);
    expect(api.posts[0]).toMatchObject({ id: row(1).id, action: "approve" });
    expect(JSON.parse(api.posts[0].body)).toEqual({
      authorizedBy: "Diretoria – Rafael",
    });
    await waitFor(() =>
      expect(screen.queryByText("Cliente 1")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Cliente 2")).toBeVisible();
    expect(api.reads).toBeGreaterThanOrEqual(2);
    dialogs.forEach((dialog) => expect(dialog).not.toHaveBeenCalled());
  });

  it.each(["", "   "])(
    "sends no body when the field holds %j",
    async (text) => {
      const api = serve();
      api.answers.push(decided(api, 1, () => sent()));
      renderQueue();
      const user = userEvent.setup();

      await openApprove(user, 1, text);
      await user.click(await findButton("Confirmar aprovação"));

      await screen.findByText(/aprovado e enviado ao ERP/);
      expect(api.posts[0].body).toBe("");
    },
  );

  it("warns when the ERP applied other prices", async () => {
    const api = serve();
    api.answers.push(decided(api, 1, () => sent(70004, true)));
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user);
    await user.click(await findButton("Confirmar aprovação"));

    expect(await screen.findByText(/nº 70004/)).toBeVisible();
    expect(
      screen.getByText("O ERP aplicou preços diferentes dos confirmados."),
    ).toBeVisible();
  });

  it("sends nothing when the approver cancels", async () => {
    const api = serve();
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "Diretoria");
    await user.click(await findButton("Cancelar"));

    expect(
      screen.queryByRole("textbox", { name: authorizedField }),
    ).not.toBeInTheDocument();
    expect(api.posts).toEqual([]);
  });

  it("keeps one panel open per row", async () => {
    serve();
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1);
    await user.click(await findButton(rejectRow(1)));

    expect(
      await screen.findByRole("textbox", { name: reasonField }),
    ).toBeVisible();
    expect(
      screen.queryByRole("textbox", { name: authorizedField }),
    ).not.toBeInTheDocument();
  });
});

describe("T10 one decision at a time", () => {
  it.each([
    ["approval", openApprove, "Confirmar aprovação", "Diretoria"],
    ["rejection", openReject, "Confirmar recusa", "Título vencido há 40 dias"],
  ] as const)(
    "sends one %s on a double click and locks every decision button",
    async (_name, open, confirm, text) => {
      const api = serve();
      const held = gate();
      api.answers.push(async () => {
        await held.wait;
        return decided(api, 1, () =>
          confirm === "Confirmar aprovação"
            ? sent()
            : HttpResponse.json({ status: "REJECTED" }),
        )();
      });
      renderQueue();
      const user = userEvent.setup();

      await open(user, 1, text);
      await user.dblClick(await findButton(confirm));

      await waitFor(() => expect(api.posts).toHaveLength(1));
      expect(decisionButtons().every((entry) => locked(entry))).toBe(true);
      held.open();
      await waitFor(() =>
        expect(screen.queryByText("Cliente 1")).not.toBeInTheDocument(),
      );
      expect(api.posts).toHaveLength(1);
    },
  );

  it("sends one approval when Enter is pressed twice", async () => {
    const api = serve();
    const held = gate();
    api.answers.push(async () => {
      await held.wait;
      return decided(api, 1, () => sent())();
    });
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "Diretoria");
    (await findButton("Confirmar aprovação")).focus();
    await user.keyboard("{Enter}{Enter}");

    await waitFor(() => expect(api.posts).toHaveLength(1));
    held.open();
    await screen.findByText(/aprovado e enviado ao ERP/);
    expect(api.posts).toHaveLength(1);
  });

  it("sends nothing on a double click of the opener and keeps the panel open", async () => {
    const api = serve();
    renderQueue();
    const user = userEvent.setup();

    await user.dblClick(await findButton(approveRow(1)));

    expect(
      await screen.findByRole("textbox", { name: authorizedField }),
    ).toBeVisible();
    expect(api.posts).toEqual([]);
  });

  it("keeps the buttons locked when the approver leaves and comes back", async () => {
    const api = serve();
    const held = gate();
    api.answers.push(async () => {
      await held.wait;
      return decided(api, 1, () => sent())();
    });
    const { router } = renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "Diretoria");
    await user.click(await findButton("Confirmar aprovação"));
    await waitFor(() => expect(api.posts).toHaveLength(1));
    await act(() => router.navigate("/pedidos"));
    await act(() => router.navigate("/fila-do-financeiro"));

    await screen.findByText("Cliente 2");
    expect(locked(await findButton(approveRow(2)))).toBe(true);
    expect(locked(await findButton(rejectRow(2)))).toBe(true);
    expect(api.posts).toHaveLength(1);
    held.open();
    await waitFor(() => expect(locked(button(approveRow(2)))).toBe(false));
  });

  it("frees the buttons after a new read when the queue left the cache while away", async () => {
    const api = serve();
    const held = gate();
    api.answers.push(async () => {
      await held.wait;
      return HttpResponse.error();
    });
    const { router, cache } = renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "Diretoria");
    await user.click(await findButton("Confirmar aprovação"));
    await waitFor(() => expect(api.posts).toHaveLength(1));
    await act(() => router.navigate("/pedidos"));
    // The uncertain answer arrives with the queue off the screen: nothing
    // reads it again, and the cache drops it before the approver is back.
    held.open();
    await waitFor(() => expect(cache.isMutating()).toBe(0));
    cache.removeQueries({ queryKey: ["orders", "api", "finance-queue"] });
    await act(() => router.navigate("/fila-do-financeiro"));

    await screen.findByText("Cliente 2");
    await waitFor(() => expect(locked(button(approveRow(2)))).toBe(false));
    expect(locked(button(rejectRow(2)))).toBe(false);
    expect(api.posts).toHaveLength(1);
  });

  it("keeps every decision locked after a success until the queue is read again", async () => {
    const api = serve();
    // Two orders of one customer: the other one still shows the old
    // available limit until the queue is read again.
    api.orders = [row(1), { ...row(2), customer: row(1).customer }];
    const reread = gate();
    api.answers.push(() => {
      api.holdReads = reread.wait;
      return decided(api, 1, () => sent())();
    });
    renderQueue();
    const user = userEvent.setup();

    const [first] = await screen.findAllByRole("button", {
      name: approveRow(1),
    });
    await user.click(first);
    await paste(user, authorizedField, "Diretoria");
    await user.click(await findButton("Confirmar aprovação"));

    await screen.findByText(/aprovado e enviado ao ERP/);
    await waitFor(() => expect(api.reads).toBe(2));
    expect(screen.getAllByRole("button", { name: approveRow(1) })).toHaveLength(
      2,
    );
    expect(decisionButtons().every((entry) => locked(entry))).toBe(true);
    reread.open();
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: approveRow(1) }),
      ).toHaveLength(1),
    );
    await waitFor(() => expect(locked(button(approveRow(1)))).toBe(false));
    expect(locked(button(rejectRow(1)))).toBe(false);
    expect(api.posts).toHaveLength(1);
  });
});

describe("T11 who authorized it", () => {
  it("sends 120 characters", async () => {
    const api = serve();
    api.answers.push(decided(api, 1, () => sent()));
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "x".repeat(120));
    await user.click(await findButton("Confirmar aprovação"));

    await screen.findByText(/aprovado e enviado ao ERP/);
    expect(JSON.parse(api.posts[0].body)).toEqual({
      authorizedBy: "x".repeat(120),
    });
  });

  it("refuses 121 characters and sends nothing", async () => {
    const api = serve();
    renderQueue();
    const user = userEvent.setup();

    const field = await openApprove(user, 1, "x".repeat(121));
    await user.click(await findButton("Confirmar aprovação"));

    expect(await screen.findByText("Use até 120 caracteres.")).toBeVisible();
    expect(field).toHaveAccessibleDescription(
      expect.stringContaining("Use até 120 caracteres."),
    );
    expect(api.posts).toEqual([]);
  });
});

describe("T12 rejecting", () => {
  it.each([
    ["", reasonNeeded],
    ["   ", reasonNeeded],
    ["123456789", reasonNeeded],
    ["x".repeat(501), "Use até 500 caracteres."],
  ])("refuses %j and sends nothing", async (text, message) => {
    const api = serve();
    renderQueue();
    const user = userEvent.setup();

    const field = await openReject(user, 1, text);
    await user.click(await findButton("Confirmar recusa"));

    expect(await screen.findByText(message)).toBeVisible();
    expect(field).toHaveAccessibleDescription(expect.stringContaining(message));
    expect(api.posts).toEqual([]);
  });

  it.each([
    ["1234567890", "1234567890"],
    ["  Título vencido há 40 dias  ", "Título vencido há 40 dias"],
  ])("sends %j once as %j", async (text, reason) => {
    const api = serve();
    api.answers.push(
      decided(api, 1, () => HttpResponse.json({ status: "REJECTED" })),
    );
    renderQueue();
    const user = userEvent.setup();

    await openReject(user, 1, text);
    await user.click(await findButton("Confirmar recusa"));

    const result = await screen.findByText("Pedido de Cliente 1 recusado.");
    expect(result.closest('[role="status"]')).not.toBeNull();
    expect(api.posts).toHaveLength(1);
    expect(api.posts[0]).toMatchObject({ id: row(1).id, action: "reject" });
    expect(JSON.parse(api.posts[0].body)).toEqual({ reason });
    await waitFor(() =>
      expect(screen.queryByText("Cliente 1")).not.toBeInTheDocument(),
    );
  });
});

describe("T13 an order that was already decided", () => {
  it.each([
    ["approve", "order-not-awaiting-finance", false],
    ["approve", "order-being-sent", true],
    ["reject", "order-not-awaiting-finance", false],
  ] as const)("says so for %s answered %s", async (action, type, beingSent) => {
    const api = serve();
    api.answers.push(decided(api, 1, refuses(409, type)));
    renderQueue();
    const user = userEvent.setup();

    if (action === "approve") {
      await openApprove(user, 1, "Diretoria");
      await user.click(await findButton("Confirmar aprovação"));
    } else {
      await openReject(user, 1, "Título vencido há 40 dias");
      await user.click(await findButton("Confirmar recusa"));
    }

    const message = await screen.findByText("Este pedido já foi decidido.");
    expect(message.closest('[role="alert"]')).not.toBeNull();
    expect(
      Boolean(screen.queryByText("Ele está sendo enviado ao ERP agora.")),
    ).toBe(beingSent);
    await waitFor(() =>
      expect(screen.queryByText("Cliente 1")).not.toBeInTheDocument(),
    );
    expect(pageText()).not.toMatch(/SERVER-|order-/);
  });

  it.each([
    ["reject", "order-being-sent", "Não foi possível recusar o pedido."],
    ["reject", "something-new", "Não foi possível recusar o pedido."],
    ["approve", "something-new", "Não foi possível aprovar o pedido."],
  ] as const)(
    "gives only the generic message to %s answered %s",
    async (action, type, message) => {
      const api = serve();
      api.answers.push(refuses(409, type));
      renderQueue();
      const user = userEvent.setup();

      if (action === "approve") {
        await openApprove(user, 1, "Diretoria");
        await user.click(await findButton("Confirmar aprovação"));
      } else {
        await openReject(user, 1, "Título vencido há 40 dias");
        await user.click(await findButton("Confirmar recusa"));
      }

      expect(await screen.findByText(message)).toBeVisible();
      expect(screen.queryByText("Este pedido já foi decidido.")).toBeNull();
      expect(pageText()).not.toMatch(/SERVER-|something-new|order-being-sent/);
    },
  );

  it.each(["order-not-awaiting-finance", "order-being-sent"] as const)(
    "tells the later of two approvers, answered %s, that it was decided",
    async (type) => {
      const api = serve();
      // The first approval is delivered; the one made at the same moment on
      // the other order finds it taken, as when two approvers act on one order.
      api.answers.push(
        decided(api, 1, () => sent()),
        decided(api, 2, refuses(409, type)),
      );
      renderQueue();
      const user = userEvent.setup();

      await openApprove(user, 1, "Diretoria");
      await user.click(await findButton("Confirmar aprovação"));
      await screen.findByText(/aprovado e enviado ao ERP/);
      // The decisions wait for the queue to be read again after a success.
      await waitFor(() =>
        expect(screen.queryByText("Cliente 1")).not.toBeInTheDocument(),
      );
      await openApprove(user, 2, "Diretoria");
      await user.click(await findButton("Confirmar aprovação"));

      expect(
        await screen.findByText("Este pedido já foi decidido."),
      ).toBeVisible();
      expect(
        Boolean(screen.queryByText("Ele está sendo enviado ao ERP agora.")),
      ).toBe(type === "order-being-sent");
      await waitFor(() =>
        expect(screen.queryByText("Cliente 2")).not.toBeInTheDocument(),
      );
      expect(api.posts.map((post) => post.id)).toEqual([row(1).id, row(2).id]);
      expect(pageText()).not.toMatch(/SERVER-|order-/);
    },
  );

  it("lists one line per reason when the customer cannot be approved", async () => {
    const api = serve();
    api.answers.push(
      refuses(409, "customer-not-eligible", {
        reasons: ["OVERDUE_RECEIVABLES", "CUSTOMER_TRANSFERRED"],
      }),
    );
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "Diretoria");
    await user.click(await findButton("Confirmar aprovação"));

    expect(
      await screen.findByText("O cliente tem título vencido."),
    ).toBeVisible();
    expect(
      screen.getByText(
        "O cliente não está mais na carteira do vendedor deste pedido.",
      ),
    ).toBeVisible();
    expect(screen.getByText("Cliente 1")).toBeVisible();
    await waitFor(() => expect(locked(button(rejectRow(1)))).toBe(false));
  });

  it("says what to do next and lets the order be rejected once", async () => {
    const api = serve();
    api.answers.push(
      refuses(409, "customer-not-eligible", {
        reasons: ["OVERDUE_RECEIVABLES"],
      }),
      decided(api, 1, () => HttpResponse.json({ status: "REJECTED" })),
    );
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "Diretoria");
    await user.click(await findButton("Confirmar aprovação"));

    expect(
      await screen.findByText(
        "O pedido continua na fila. Se a situação do cliente não mudar, recuse com o motivo para avisar o vendedor.",
      ),
    ).toBeVisible();
    await waitFor(() => expect(locked(button(rejectRow(1)))).toBe(false));
    await openReject(user, 1, "Cliente com título vencido há 40 dias");
    await user.click(await findButton("Confirmar recusa"));

    expect(
      await screen.findByText("Pedido de Cliente 1 recusado."),
    ).toBeVisible();
    expect(api.posts.map((post) => post.action)).toEqual(["approve", "reject"]);
    expect(JSON.parse(api.posts[1].body)).toEqual({
      reason: "Cliente com título vencido há 40 dias",
    });
    await waitFor(() =>
      expect(screen.queryByText("Cliente 1")).not.toBeInTheDocument(),
    );
  });
});

describe("T14 approval failures", () => {
  const uncertain =
    "Não foi possível confirmar a aprovação. Confira a fila antes de tentar de novo.";

  it.each([
    [
      "an ERP refusal",
      refuses(422, "order-refused-by-erp", {
        detail: "O ERP recusou o item P00012.",
        productCodes: ["P00012"],
      }),
      /O ERP recusou o item P00012\./,
      false,
    ],
    [
      "a failed delivery",
      refuses(503, "order-send-failed"),
      /O envio ao ERP falhou/,
      false,
    ],
    [
      "sending switched off",
      refuses(503),
      /O envio pelo portal está indisponível agora e nada foi enviado\. O pedido continua na fila\./,
      true,
    ],
    [
      "too many requests",
      refuses(429),
      /Muitas aprovações em pouco tempo\./,
      false,
    ],
    ["a 403", refuses(403), /Você não pode decidir este pedido\./, false],
    ["a 404", refuses(404), /Pedido não encontrado\./, false],
    [
      "a 400",
      refuses(400),
      /Confira o campo Quem autorizou e tente de novo\./,
      false,
    ],
    ["a 500", refuses(500), new RegExp(uncertain), true],
    [
      "a network error",
      () => HttpResponse.error(),
      new RegExp(uncertain),
      true,
    ],
    [
      "a body outside the contract",
      () => HttpResponse.json({ status: "APPROVED" }),
      new RegExp(uncertain),
      true,
    ],
  ])(
    "explains %s with fixed text and sends once",
    async (_name, answer, message, locksUntilRead) => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      const api = serve();
      const held = gate();
      api.answers.push(() => {
        api.holdReads = held.wait;
        return answer();
      });
      renderQueue();
      const user = userEvent.setup();

      await openApprove(user, 1, "Diretoria");
      await user.click(await findButton("Confirmar aprovação"));

      const found = await screen.findByText(message);
      expect(found.closest('[role="alert"]')).not.toBeNull();
      await waitFor(() => expect(api.reads).toBeGreaterThanOrEqual(2));
      if (locksUntilRead) {
        expect(locked(button(approveRow(2)))).toBe(true);
        expect(locked(button(rejectRow(2)))).toBe(true);
      }
      held.open();
      await waitFor(() => expect(locked(button(approveRow(2)))).toBe(false));
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(api.posts).toHaveLength(1);
      expect(pageText()).not.toMatch(/SERVER-/);
      expect(JSON.stringify(logged.mock.calls)).not.toMatch(/SERVER-/);
    },
  );

  it.each([
    [
      "a body outside the contract",
      () => HttpResponse.json({ status: "APPROVED", detail: "SERVER-DETAIL" }),
      200,
    ],
    ["an unknown conflict", refuses(409, "something-new"), 409],
    ["a 500", refuses(500), null],
  ])("reports %s with its status only", async (_name, answer, status) => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map(
      (method) => vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    const reported: unknown[][] = [];
    const restore = setErrorReporter((...args) => {
      reported.push(args);
    });
    const api = serve();
    api.answers.push(answer);
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "Diretoria");
    await user.click(await findButton("Confirmar aprovação"));
    await screen.findByRole("alert");
    await waitFor(() => expect(api.reads).toBeGreaterThanOrEqual(2));
    restore();

    expect(reported).toHaveLength(status === null ? 0 : 1);
    for (const [error, context] of reported as [Error, unknown][]) {
      expect(error.message).toBe(
        `Order decision failed with an unexpected response (status ${status}).`,
      );
      expect(error.cause).toBeUndefined();
      expect(context).toBeUndefined();
    }
    const printed = spies.flatMap((spy) => spy.mock.calls);
    expect(JSON.stringify(printed)).not.toMatch(/SERVER-/);
  });

  it("says the order went back to draft after an ERP refusal", async () => {
    const api = serve();
    api.answers.push(
      refuses(422, "order-refused-by-erp", {
        detail: "O ERP recusou o item P00012.",
        productCodes: ["P00012"],
      }),
    );
    renderQueue();
    const user = userEvent.setup();

    await openApprove(user, 1, "Diretoria");
    await user.click(await findButton("Confirmar aprovação"));

    expect(await screen.findByText(/voltou para rascunho/)).toBeVisible();
  });
});

describe("T21 rejection failures", () => {
  const uncertain =
    "Não foi possível confirmar a recusa. Confira a fila antes de tentar de novo.";

  it.each([
    ["a 400", refuses(400), /Confira o motivo e tente de novo\./, false],
    ["a 403", refuses(403), /Você não pode decidir este pedido\./, false],
    ["a 404", refuses(404), /Pedido não encontrado\./, false],
    ["a 429", refuses(429), /Muitas recusas em pouco tempo\./, false],
    ["a 503", refuses(503), new RegExp(uncertain), true],
    ["a 500", refuses(500), new RegExp(uncertain), true],
    [
      "a network error",
      () => HttpResponse.error(),
      new RegExp(uncertain),
      true,
    ],
    [
      "a body outside the contract",
      () => HttpResponse.json({ status: "APPROVED" }),
      new RegExp(uncertain),
      true,
    ],
  ])(
    "explains %s with fixed text and sends once",
    async (_name, answer, message, locksUntilRead) => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      const api = serve();
      const held = gate();
      api.answers.push(() => {
        api.holdReads = held.wait;
        return answer();
      });
      renderQueue();
      const user = userEvent.setup();

      await openReject(user, 1, "Título vencido há 40 dias");
      await user.click(await findButton("Confirmar recusa"));

      const found = await screen.findByText(message);
      expect(found.closest('[role="alert"]')).not.toBeNull();
      await waitFor(() => expect(api.reads).toBeGreaterThanOrEqual(2));
      if (locksUntilRead) {
        expect(locked(button(approveRow(2)))).toBe(true);
        expect(locked(button(rejectRow(2)))).toBe(true);
      }
      held.open();
      await waitFor(() => expect(locked(button(approveRow(2)))).toBe(false));
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(api.posts).toHaveLength(1);
      expect(pageText()).not.toMatch(/SERVER-/);
      expect(JSON.stringify(logged.mock.calls)).not.toMatch(/SERVER-/);
    },
  );

  it.each([
    [
      "a body outside the contract",
      () => HttpResponse.json({ status: "APPROVED", detail: "SERVER-DETAIL" }),
      200,
    ],
    ["an unknown conflict", refuses(409, "something-new"), 409],
    ["a 500", refuses(500), null],
  ])("reports %s with its status only", async (_name, answer, status) => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map(
      (method) => vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    const reported: unknown[][] = [];
    const restore = setErrorReporter((...args) => {
      reported.push(args);
    });
    const api = serve();
    api.answers.push(answer);
    renderQueue();
    const user = userEvent.setup();

    await openReject(user, 1, "Título vencido há 40 dias");
    await user.click(await findButton("Confirmar recusa"));
    await screen.findByRole("alert");
    await waitFor(() => expect(api.reads).toBeGreaterThanOrEqual(2));
    restore();

    expect(reported).toHaveLength(status === null ? 0 : 1);
    for (const [error, context] of reported as [Error, unknown][]) {
      expect(error.message).toBe(
        `Order decision failed with an unexpected response (status ${status}).`,
      );
      expect(error.cause).toBeUndefined();
      expect(context).toBeUndefined();
    }
    const printed = spies.flatMap((spy) => spy.mock.calls);
    expect(JSON.stringify(printed)).not.toMatch(/SERVER-/);
  });
});

describe("S3-12 finance decisions at the ceiling", () => {
  it.each([true, false])(
    "handles a stale queue with a valid ceiling response of %s",
    async (valid) => {
      const api = serve();
      api.answers.push(
        refuses(
          409,
          "order-over-approval-ceiling",
          valid
            ? {
                creditLimitCents: 10_000_000,
                totalCents: 6_000_000,
                exceedsCents: 3_200_000,
                exceedsBasisPoints: 3200,
              }
            : { exceedsBasisPoints: "3200" },
        ),
      );
      renderQueue();
      const user = userEvent.setup();
      await openApprove(user);
      const reads = api.reads;
      await user.click(await findButton("Confirmar aprovação"));

      expect(
        await screen.findByText(
          valid
            ? "Precisa da diretoria: passa 32% do limite"
            : "Não foi possível aprovar o pedido.",
        ),
      ).toBeVisible();
      expect(
        screen.queryByText(/aprovado e enviado ao ERP/),
      ).not.toBeInTheDocument();
      expect(api.posts).toHaveLength(1);
      await waitFor(() => expect(api.reads).toBeGreaterThan(reads));
    },
  );

  it("still sends a rejection for an order above the ceiling", async () => {
    const api = serve();
    api.orders[0] = {
      ...api.orders[0]!,
      withinApprovalCeiling: false,
      exceedsBasisPoints: 3200,
    };
    api.answers.push(
      decided(api, 1, () => HttpResponse.json({ status: "REJECTED" })),
    );
    renderQueue();
    const user = userEvent.setup();
    await findButton("Recusar pedido de Cliente 1");
    expect(
      screen.queryByRole("button", { name: "Aprovar pedido de Cliente 1" }),
    ).not.toBeInTheDocument();

    const reason = "Excede o limite de aprovação";
    await openReject(user, 1, reason);
    await user.click(await findButton("Confirmar recusa"));
    expect(
      await screen.findByText("Pedido de Cliente 1 recusado."),
    ).toBeVisible();
    expect(api.posts).toEqual([
      { id: row(1).id, action: "reject", body: JSON.stringify({ reason }) },
    ]);
  });
});

describe("S3-41 inconsistent approval ceiling", () => {
  it("S3-41-A5 hides approval for contradictory rows and keeps other rows usable", async () => {
    const api = serve();
    api.orders = [
      { ...row(1), exceedsBasisPoints: 2001, withinApprovalCeiling: true },
      { ...row(2), exceedsBasisPoints: null, withinApprovalCeiling: true },
      row(3),
    ];
    renderQueue();
    await screen.findByText("Cliente 1");
    for (const index of [1, 2]) {
      expect(
        screen.queryByRole("button", { name: approveRow(index) }),
      ).toBeNull();
      expect(
        screen.getByRole("button", { name: rejectRow(index) }),
      ).toBeEnabled();
    }
    expect(screen.getAllByRole("note")).toHaveLength(2);
    expect(screen.getByRole("button", { name: approveRow(3) })).toBeEnabled();
    expect(api.posts).toHaveLength(0);
  });
});

describe("S3-41 queue read recovery", () => {
  it("S3-41 unlocks decisions with Tentar de novo after a failed reread without repeating the POST", async () => {
    const api = serve();
    api.answers.push(decided(api, 1, sent));
    renderQueue();
    await screen.findByText("Cliente 1");
    // The queue query does not retry: one failed reread shows the error at once.
    api.failQueueReads = 1;
    const readsBeforeDecision = api.reads;
    const user = userEvent.setup();
    await openApprove(user, 1, "Diretoria");
    await user.click(await findButton("Confirmar aprovação"));
    await screen.findByText("Não foi possível carregar a fila.");
    expect(api.reads).toBe(readsBeforeDecision + 1);
    const decision = {
      id: row(1).id,
      action: "approve",
      body: JSON.stringify({ authorizedBy: "Diretoria" }),
    };
    expect(api.posts).toEqual([decision]);

    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await findButton(approveRow(2))).toBeEnabled();
    expect(api.reads).toBe(readsBeforeDecision + 2);
    expect(api.posts).toEqual([decision]);
  });
});

describe("S3-41 approval ceiling boundary", () => {
  it("allows exactly 2,000 basis points and follows a false server flag", async () => {
    const api = serve();
    api.orders = [
      { ...row(1), exceedsBasisPoints: 2000, withinApprovalCeiling: true },
      { ...row(2), exceedsBasisPoints: 180, withinApprovalCeiling: false },
    ];
    renderQueue();
    await screen.findByText("Cliente 1");
    expect(screen.getByRole("button", { name: approveRow(1) })).toBeVisible();
    expect(screen.queryByRole("button", { name: approveRow(2) })).toBeNull();
    expect(screen.getByRole("button", { name: rejectRow(2) })).toBeVisible();
    expect(api.posts).toHaveLength(0);
  });
});
