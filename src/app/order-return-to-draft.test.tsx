import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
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

afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const returnAction = { name: "Voltar ao rascunho" };
const editor = { name: "Pedido em montagem" };
const unconfirmed =
  "Não foi possível confirmar a volta ao rascunho. Confira o status do pedido.";

function eligible(status = "CREDIT_BLOCKED", isOwner = true) {
  return detail({
    status,
    isOwner,
    canReturnToDraft: true,
    history: [created, change("DRAFT", status, null)],
  });
}

function returned(api: ReturnType<typeof serve>) {
  return () => {
    api.order = {
      ...api.order,
      status: "DRAFT",
      canReturnToDraft: false,
      history: [
        ...(api.order.history as unknown[]),
        change(String(api.order.status), "DRAFT", null),
      ],
    };
    return HttpResponse.json({ status: "DRAFT" });
  };
}

describe("S3-12 return to draft", () => {
  it.each(["CREDIT_BLOCKED", "REJECTED", "SEND_ERROR"])(
    "returns an owned %s order with one bodyless POST and opens the editor",
    async (status) => {
      const api = serve(eligible(status));
      api.answers.push(returned(api));
      renderOrder();

      await screen.findByRole("heading", { name: "Histórico" });
      const readsBefore = api.reads;
      await userEvent.setup().click(screen.getByRole("button", returnAction));

      expect(await screen.findByRole("heading", editor)).toBeVisible();
      expect(
        screen.queryByRole("button", returnAction),
      ).not.toBeInTheDocument();
      expect(api.posts).toEqual([{ action: "back-to-draft", body: "" }]);
      expect(api.reads).toBeGreaterThan(readsBefore);
      if (status === "SEND_ERROR") {
        expect(screen.getByText(/Erro de envio\s*→\s*Rascunho/)).toBeVisible();
      }
    },
  );

  it.each([
    { role: "MANAGER", status: "CREDIT_BLOCKED", owner: false, flag: false },
    { role: "FINANCE", status: "REJECTED", owner: false, flag: false },
    { role: "SELLER", status: "SEND_ERROR", owner: false, flag: false },
    { role: "SELLER", status: "DRAFT", owner: true, flag: false },
    { role: "SELLER", status: "SENT", owner: true, flag: false },
    { role: "SELLER", status: "CREDIT_BLOCKED", owner: true, flag: undefined },
  ] as const)(
    "hides the action for $role on $status with permission $flag",
    async ({ role, status, owner, flag }) => {
      const api = serve({ ...eligible(status, owner), canReturnToDraft: flag });
      renderOrder(role);
      await screen.findByRole("heading", { name: "Histórico" });
      expect(
        screen.queryByRole("button", returnAction),
      ).not.toBeInTheDocument();
      expect(api.posts).toEqual([]);
    },
  );

  it("keeps a transferred order read-only after return", async () => {
    const api = serve(eligible("SEND_ERROR", false));
    api.answers.push(returned(api));
    renderOrder();

    await screen.findByRole("heading", { name: "Histórico" });
    expect(
      screen.getByText(
        "O pedido volta ao rascunho e deixa de contar no limite do cliente. Ele fica só para consulta.",
      ),
    ).toBeVisible();
    expect(
      screen.queryByText("O pedido volta para você ajustar e enviar de novo."),
    ).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", returnAction));

    expect(
      await screen.findByText(/Erro de envio\s*→\s*Rascunho/),
    ).toBeVisible();
    expect(screen.queryByRole("heading", editor)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", returnAction)).not.toBeInTheDocument();
    expect(api.posts).toEqual([{ action: "back-to-draft", body: "" }]);
  });

  it("ignores duplicate activation during a pending return", async () => {
    const api = serve(eligible());
    let finish!: (response: Response) => void;
    const answer = new Promise<Response>((resolve) => {
      finish = resolve;
    });
    api.answers.push(() => answer);
    renderOrder();
    await screen.findByRole("heading", { name: "Histórico" });
    expect(
      screen.getByText("O pedido volta para você ajustar e enviar de novo."),
    ).toBeVisible();
    const button = screen.getByRole("button", returnAction);

    try {
      await userEvent.setup().dblClick(button);
      expect(
        screen.getByRole("button", { name: "Voltando ao rascunho…" }),
      ).toHaveAttribute("aria-disabled", "true");
      await waitFor(() => expect(api.posts).toHaveLength(1));
    } finally {
      finish(returned(api)());
    }
    expect(await screen.findByRole("heading", editor)).toBeVisible();
    expect(api.posts).toEqual([{ action: "back-to-draft", body: "" }]);
  });

  it("stops polling a sending order after the confirmed return", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const api = serve({
      ...eligible("SENDING"),
      history: [
        created,
        {
          ...change("DRAFT", "SENDING", null),
          changedAt: new Date().toISOString(),
        },
      ],
    });
    api.answers.push(returned(api));
    renderOrder();
    await screen.findByRole("heading", { name: "Histórico" });
    const button = screen.getByRole("button", returnAction);
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    await waitFor(() => expect(api.reads).toBeGreaterThanOrEqual(2));
    const before = api.reads;

    await userEvent.setup().click(button);
    expect(await screen.findByRole("heading", editor)).toBeVisible();
    await waitFor(() => expect(api.reads).toBeGreaterThan(before));
    expect(api.posts).toEqual([{ action: "back-to-draft", body: "" }]);
    const after = api.reads;
    await act(() => vi.advanceTimersByTimeAsync(5_250));
    expect(api.reads).toBe(after);
  });

  it.each([
    [400, undefined, "Não foi possível voltar o pedido ao rascunho."],
    [415, undefined, "Não foi possível voltar o pedido ao rascunho."],
    [
      403,
      undefined,
      "Só o vendedor do cliente pode voltar este pedido ao rascunho.",
    ],
    [404, undefined, "Pedido não encontrado."],
    [
      409,
      "order-erp-presence-unknown",
      "Ainda não dá para saber se o pedido está no ERP. Tente de novo em alguns minutos.",
    ],
    [
      409,
      "order-in-erp",
      "O pedido está no ERP. Use Tentar de novo para registrá-lo.",
    ],
    [
      409,
      "order-being-sent",
      "O pedido ainda está sendo enviado. Aguarde alguns segundos e tente de novo.",
    ],
    [
      409,
      "order-not-returnable",
      "Este pedido não pode voltar ao rascunho agora.",
    ],
    [429, undefined, "Muitas tentativas. Aguarde um minuto."],
    [503, undefined, "O envio de pedidos está desligado agora."],
    [503, "other-problem", unconfirmed],
    [500, undefined, unconfirmed],
  ] as const)(
    "handles HTTP %s %s with fixed copy and rereads",
    async (status, type, message) => {
      const api = serve(eligible());
      api.answers.push(refuses(status, type));
      renderOrder();
      await screen.findByRole("heading", { name: "Histórico" });
      const before = api.reads;

      await userEvent.setup().click(screen.getByRole("button", returnAction));

      expect(await screen.findByText(message)).toBeVisible();
      expect(screen.queryByText(/SERVER-DETAIL/)).not.toBeInTheDocument();
      await waitFor(() => expect(api.reads).toBeGreaterThan(before));
      expect(api.posts).toHaveLength(1);
    },
  );

  it.each([
    ["network error", () => HttpResponse.error()],
    ["invalid success", () => HttpResponse.json({ status: "SENT" })],
  ] as const)("cannot confirm a return after %s", async (_name, answer) => {
    const api = serve(eligible("SEND_ERROR"));
    api.answers.push(answer);
    renderOrder();
    await screen.findByRole("heading", { name: "Histórico" });
    await userEvent.setup().click(screen.getByRole("button", returnAction));

    expect(await screen.findByText(unconfirmed)).toBeVisible();
    expect(screen.queryByRole("heading", editor)).not.toBeInTheDocument();
    expect(api.posts).toHaveLength(1);
  });

  it.each([
    [
      "SEND_ERROR",
      false,
      "order-in-erp",
      "O pedido está no ERP e não pode voltar ao rascunho.",
    ],
    [
      "SEND_ERROR",
      true,
      "order-erp-presence-unknown",
      "Ainda não dá para saber se o pedido está no ERP. Tente de novo em alguns minutos.",
    ],
    [
      "SENDING",
      true,
      "order-being-sent",
      "O pedido ainda está sendo enviado. Aguarde alguns segundos e tente de novo.",
    ],
  ] as const)(
    "keeps %s after a refused return",
    async (status, owned, type, notice) => {
      const api = serve(eligible(status, owned));
      api.answers.push(refuses(409, type));
      renderOrder();
      await screen.findByRole("heading", { name: "Histórico" });
      await userEvent.setup().click(screen.getByRole("button", returnAction));

      expect(await screen.findByText(notice)).toBeVisible();
      expect(
        screen.getAllByText(status === "SENDING" ? /Enviando/ : /Erro de envio/)
          .length,
      ).toBeGreaterThan(0);
      expect(screen.queryByRole("heading", editor)).not.toBeInTheDocument();
    },
  );

  it("drops a refused return notice once the order moves on", async () => {
    const api = serve(eligible("SENDING"));
    const notice =
      "O pedido ainda está sendo enviado. Aguarde alguns segundos e tente de novo.";
    api.answers.push(() => {
      api.order = {
        ...api.order,
        status: "SENT",
        canReturnToDraft: false,
        erpOrderNumber: 4021,
        history: [
          ...(api.order.history as unknown[]),
          change("SENDING", "SENT", null),
        ],
      };
      return refuses(409, "order-being-sent")();
    });
    renderOrder();
    await screen.findByRole("heading", { name: "Histórico" });

    await userEvent.setup().click(screen.getByRole("button", returnAction));

    expect(
      (await screen.findAllByText(/Enviado ao ERP/)).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", returnAction)).not.toBeInTheDocument();
  });

  it("shows the read error, not the return notice, when the reread fails", async () => {
    const api = serve(eligible());
    api.answers.push(() => {
      server.use(
        http.get(endpoint, () =>
          HttpResponse.json({ status: 403 }, { status: 403 }),
        ),
      );
      return refuses(409, "order-not-returnable")();
    });
    renderOrder();
    await screen.findByRole("heading", { name: "Histórico" });

    await userEvent.setup().click(screen.getByRole("button", returnAction));

    expect(
      await screen.findByText("Você não tem acesso a este pedido."),
    ).toBeVisible();
    expect(
      screen.queryByText("Este pedido não pode voltar ao rascunho agora."),
    ).not.toBeInTheDocument();
  });
});

describe("S3-12 credit provenance", () => {
  it("drops provenance after a replacement response that has no source", async () => {
    serve({
      ...eligible("DRAFT"),
      canReturnToDraft: false,
      credit: { availableCents: 3_000_000, exceedsCents: 0, source: "synced" },
      history: [created],
    });
    const writes: unknown[] = [];
    server.use(
      http.put(`${endpoint}/items`, async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json(
          detail({
            status: "DRAFT",
            items: [],
            totalCents: 0,
            credit: { availableCents: 3_000_000, exceedsCents: 0 },
          }),
        );
      }),
    );
    renderOrder();
    await screen.findByRole("heading", editor);
    expect(
      screen.getByText("Números da última sincronização com o ERP."),
    ).toBeVisible();

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /^Remover/ }));
    await waitFor(() => {
      expect(
        screen.queryByText("Números da última sincronização com o ERP."),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText("Disponível já descontando os pedidos em trânsito."),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByText("O número que vale é o do envio.")).toBeVisible();
    expect(writes).toEqual([{ items: [] }]);
  });

  it.each(["erp", "synced", undefined] as const)(
    "shows the draft notices for source %s",
    async (source) => {
      serve({
        ...eligible("DRAFT"),
        canReturnToDraft: false,
        credit: { availableCents: 3_000_000, exceedsCents: 0, source },
        history: [created],
      });
      renderOrder();
      await screen.findByRole("heading", editor);

      expect(screen.getByText("O número que vale é o do envio.")).toBeVisible();
      const transit = screen.queryByText(
        "Disponível já descontando os pedidos em trânsito.",
      );
      const synced = screen.queryByText(
        "Números da última sincronização com o ERP.",
      );
      if (source) expect(transit).toBeVisible();
      else expect(transit).not.toBeInTheDocument();
      if (source === "synced") expect(synced).toBeVisible();
      else expect(synced).not.toBeInTheDocument();
    },
  );

  it.each([
    ["erp", "Crédito de agora"],
    ["synced", "Crédito da última sincronização"],
  ])(
    "describes credit in a reloaded blocked order using %s",
    async (source, wording) => {
      serve({
        ...eligible(),
        credit: { availableCents: 2_500_000, exceedsCents: 180_000, source },
      });
      renderOrder();
      await screen.findByRole("heading", { name: "Histórico" });

      expect(
        screen.getByText(
          new RegExp(
            `Bloqueado por crédito no envio\\. ${wording}, com os pedidos em trânsito`,
          ),
        ),
      ).toBeVisible();
    },
  );
});
