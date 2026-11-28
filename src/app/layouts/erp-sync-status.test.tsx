import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import { AppLayout } from "./app-layout";
import { landingByRole } from "../navigation";
import type { PortalUser } from "../navigation";
import { createPortalRoutes } from "../router";

const apiOrigin = "http://localhost:3001";
const statusUrl = `${apiOrigin}/api/v1/erp-sync/status`;
const interval = 5 * 60_000;
const observedAt = "2026-11-24T14:30:00Z";
const timestamp = "2026-11-24T13:40:00Z";
const fresh = "Atualizado em 24/11 às 10h40";
const loading = "Consultando sincronização do ERP…";
const unavailable = "Não foi possível consultar a sincronização do ERP";
const empty = "Nenhuma sincronização do ERP concluída";
const seller: PortalUser = { role: "SELLER", email: "seller@example.test" };
const roles = ["SELLER", "MANAGER", "FINANCE", "ADMIN"] as const;

function status(lastSucceededAt: string | null = timestamp) {
  return {
    lastSucceededAt,
    lastAttemptAt: "2026-11-24T14:00:00Z",
    lastOutcome: "failed",
    lastFailureKind: "upstream",
    cooldownUntil: null,
  };
}

function renderPortal({
  user = seller,
  token = "test-session",
  timeoutMs,
  queryClient = createQueryClient(),
}: {
  user?: PortalUser;
  token?: string;
  timeoutMs?: number;
  queryClient?: ReturnType<typeof createQueryClient>;
} = {}) {
  const layout = {
    user,
    erpSyncClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: () => ({ Authorization: `Bearer ${token}` }),
      timeoutMs,
    }),
  };
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });

  const landing = landingByRole[user.role];
  const router = createMemoryRouter(
    [
      {
        element: <AppLayout {...layout} />,
        children: [
          { path: landing, element: <h1>Portal home</h1> },
          { path: "/pedidos", element: <h1>Orders</h1> },
        ],
      },
    ],
    { initialEntries: [landing] },
  );
  return {
    router,
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
}

function header() {
  return within(screen.getByRole("banner"));
}

async function advance(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

async function expectStatusWithFakeTimers(label: string) {
  await vi.waitFor(() => expect(header().getByText(label)).toBeVisible());
}

function changeVisibility(hidden: boolean) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: hidden ? "hidden" : "visible",
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

afterEach(() => {
  cleanup();
  changeVisibility(false);
  Reflect.deleteProperty(document, "visibilityState");
  vi.useRealTimers();
});

describe("ERP synchronization in the portal header", () => {
  it.each(roles)(
    "shows the last successful sync and sends the session header for %s",
    async (role) => {
      vi.setSystemTime(new Date(observedAt));
      const authorization: (string | null)[] = [];
      server.use(
        http.get(statusUrl, ({ request }) => {
          authorization.push(request.headers.get("authorization"));
          return HttpResponse.json(status());
        }),
      );

      renderPortal({ user: { email: "user@example.test", role } });

      expect(await header().findByText(fresh)).toBeVisible();
      expect(header().getAllByText(fresh)).toHaveLength(1);
      expect(authorization).toEqual(["Bearer test-session"]);
    },
  );

  it("shows a pending state until the first response is validated", async () => {
    vi.setSystemTime(new Date(observedAt));
    const pending = Promise.withResolvers<void>();
    server.use(
      http.get(statusUrl, async () => {
        await pending.promise;
        return HttpResponse.json(status());
      }),
    );

    renderPortal();

    try {
      expect(header().getByText(loading)).toBeVisible();
      expect(header().queryByText(fresh)).not.toBeInTheDocument();
    } finally {
      pending.resolve();
    }
    expect(await header().findByText(fresh)).toBeVisible();
    expect(header().queryByText(loading)).not.toBeInTheDocument();
  });

  it.each([
    ["missing field", { ...status(), lastAttemptAt: undefined }],
    ["wrong type", { ...status(), lastFailureKind: 12 }],
    ["invalid outcome", { ...status(), lastOutcome: "unknown" }],
    [
      "impossible date",
      { ...status(), lastSucceededAt: "2026-02-30T10:40:00Z" },
    ],
    [
      "invalid offset",
      { ...status(), cooldownUntil: "2026-11-24T10:40:00+03:99" },
    ],
  ])("rejects HTTP 200 with a %s", async (_reason, payload) => {
    vi.setSystemTime(new Date(observedAt));
    server.use(http.get(statusUrl, () => HttpResponse.json(payload)));

    renderPortal();

    expect(await header().findByText(unavailable)).toBeVisible();
    expect(
      header().queryByText(/Atualizado em|Dados do ERP de/),
    ).not.toBeInTheDocument();
  });

  it("reports no completed synchronization even if a failed attempt exists", async () => {
    server.use(http.get(statusUrl, () => HttpResponse.json(status(null))));

    renderPortal();

    expect(await header().findByText(empty)).toBeVisible();
    expect(
      header().queryByText(/Atualizado em|Dados do ERP de/),
    ).not.toBeInTheDocument();
    expect(header().queryByText(unavailable)).not.toBeInTheDocument();
  });

  it.each(["server failure", "timeout"])(
    "keeps the current page usable after an initial %s",
    async (failure) => {
      const requests: string[] = [];
      server.use(
        http.get(statusUrl, async ({ request }) => {
          requests.push(request.method);
          if (failure === "timeout") await delay(200);
          return new HttpResponse(null, { status: 503 });
        }),
      );
      renderPortal({ timeoutMs: failure === "timeout" ? 80 : undefined });

      expect(await header().findByText(unavailable)).toBeVisible();
      expect(requests).toEqual(["GET", "GET"]);
      expect(
        screen.getByRole("heading", { name: "Portal home" }),
      ).toBeVisible();
    },
  );

  it("ages the last validated timestamp during a failed refresh and recovers", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-24T14:34:00Z"));
    const requests: string[] = [];
    server.use(
      http.get(statusUrl, ({ request }) => {
        requests.push(request.method);
        if (requests.length === 1) return HttpResponse.json(status());
        if (requests.length <= 3)
          return new HttpResponse(null, { status: 503 });
        return HttpResponse.json(status("2026-11-24T14:40:00Z"));
      }),
    );

    renderPortal();
    await expectStatusWithFakeTimers(fresh);
    await advance(interval + 1_000);
    await expectStatusWithFakeTimers(unavailable);
    expect(header().getByText(fresh)).toBeVisible();

    await advance(60_000);
    expect(header().getByText("Dados do ERP de 24/11 às 10h40")).toBeVisible();
    expect(header().getByText(unavailable)).toBeVisible();

    await advance(interval - 60_000);
    await expectStatusWithFakeTimers("Atualizado em 24/11 às 11h40");
    expect(header().queryByText(unavailable)).not.toBeInTheDocument();
  });

  it("keeps one five-minute polling sequence through navigation and tab visibility", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(observedAt));
    const responses = [
      timestamp,
      "2026-11-24T14:34:00Z",
      "2026-11-24T14:45:00Z",
    ];
    const requestedAt: number[] = [];
    server.use(
      http.get(statusUrl, () => {
        const next = responses[requestedAt.length];
        requestedAt.push(Date.now());
        return HttpResponse.json(status(next));
      }),
    );

    const { router } = renderPortal();
    await expectStatusWithFakeTimers(fresh);
    await act(() => router.navigate("/pedidos"));
    expect(screen.getByRole("heading", { name: "Orders" })).toBeVisible();
    expect(header().getAllByText(fresh)).toHaveLength(1);
    expect(requestedAt).toHaveLength(1);

    await advance(interval - 1_000);
    expect(requestedAt).toHaveLength(1);
    await advance(1_000);
    await expectStatusWithFakeTimers("Atualizado em 24/11 às 11h34");
    expect(requestedAt).toHaveLength(2);
    expect(requestedAt[1] - requestedAt[0]).toBeGreaterThanOrEqual(interval);

    await act(() => changeVisibility(true));
    await advance(2 * interval + 90_000);
    expect(requestedAt).toHaveLength(2);

    const returnedAt = Date.now();
    await act(() => changeVisibility(false));
    await advance(interval - 1);
    expect(requestedAt).toHaveLength(2);
    await advance(1);
    await expectStatusWithFakeTimers("Atualizado em 24/11 às 11h45");
    expect(requestedAt).toHaveLength(3);
    expect(requestedAt[2] - returnedAt).toBe(interval);
  });

  it("does not issue status requests without a protected client", async () => {
    vi.useFakeTimers();
    const requests = vi.fn(() => HttpResponse.json(status()));
    server.use(http.get(statusUrl, requests));
    const router = createMemoryRouter(createPortalRoutes(seller), {
      initialEntries: ["/clientes"],
    });
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("heading", { name: "Clientes" })).toBeVisible();
    expect(header().queryByText(loading)).not.toBeInTheDocument();
    await advance(2 * interval);
    expect(requests).not.toHaveBeenCalled();

    await act(() => router.navigate("/pagina-inexistente"));
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    await advance(interval);
    expect(requests).not.toHaveBeenCalled();
  });

  it("keeps a rejected session blocked after remounting beyond the default cache lifetime", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(observedAt));
    const sent: (string | null)[] = [];
    const next = Promise.withResolvers<void>();
    server.use(
      http.get(statusUrl, async ({ request }) => {
        sent.push(request.headers.get("authorization"));
        if (sent.length === 1) return HttpResponse.json(status());
        if (sent.at(-1) === "Bearer test-session") {
          return new HttpResponse(null, { status: 401 });
        }
        await next.promise;
        return HttpResponse.json(status("2026-11-24T14:50:00Z"));
      }),
    );

    const { queryClient, unmount } = renderPortal();
    await expectStatusWithFakeTimers(fresh);
    await advance(interval);
    await expectStatusWithFakeTimers(unavailable);
    expect(header().queryByText(fresh)).not.toBeInTheDocument();
    await advance(2 * interval);
    expect(sent).toEqual(["Bearer test-session", "Bearer test-session"]);

    unmount();
    // Let an unused query reach TanStack Query's default eviction deadline.
    await advance(interval + 1);
    const remounted = renderPortal({ queryClient });
    await advance(interval);
    expect(sent).toEqual(["Bearer test-session", "Bearer test-session"]);
    expect(header().getByText(unavailable)).toBeVisible();
    expect(header().queryByText(fresh)).not.toBeInTheDocument();

    remounted.unmount();
    queryClient.clear();
    renderPortal({ queryClient, token: "second-session" });
    try {
      expect(header().getByText(loading)).toBeVisible();
      expect(header().queryByText(fresh)).not.toBeInTheDocument();
    } finally {
      next.resolve();
    }
    await expectStatusWithFakeTimers("Atualizado em 24/11 às 11h50");
    expect(sent).toEqual([
      "Bearer test-session",
      "Bearer test-session",
      "Bearer second-session",
    ]);
  });

  it.each(["2026-11-24T02:05:00Z", "2026-11-23T23:05:00-03:00"])(
    "uses Recife calendar time for the instant %s",
    async (instant) => {
      vi.setSystemTime(new Date("2026-11-24T02:10:00Z"));
      server.use(http.get(statusUrl, () => HttpResponse.json(status(instant))));

      renderPortal();

      expect(
        await header().findByText("Atualizado em 23/11 às 23h05"),
      ).toBeVisible();
    },
  );

  it("accepts six fractional digits and crosses the one-hour line at millisecond precision", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-24T14:39:55Z"));
    const requests: string[] = [];
    server.use(
      http.get(statusUrl, ({ request }) => {
        requests.push(request.method);
        const instant =
          requests.length === 1
            ? "2026-11-24T13:40:00.123456Z"
            : "2026-11-24T14:44:00Z";
        return HttpResponse.json(status(instant));
      }),
    );

    renderPortal();
    await expectStatusWithFakeTimers(fresh);
    await advance(Date.parse("2026-11-24T14:40:00.122Z") - Date.now());
    expect(
      header().queryByText("Dados do ERP de 24/11 às 10h40"),
    ).not.toBeInTheDocument();
    await advance(1);
    expect(header().getByText(fresh)).toBeVisible();
    await advance(1);
    expect(header().getByText("Dados do ERP de 24/11 às 10h40")).toBeVisible();

    await advance(interval);
    await expectStatusWithFakeTimers("Atualizado em 24/11 às 11h44");
  });

  it("shows the stale warning for a successful sync at 10h05 viewed at 11h30", async () => {
    vi.setSystemTime(new Date(observedAt));
    server.use(
      http.get(statusUrl, () =>
        HttpResponse.json(status("2026-11-24T13:05:00Z")),
      ),
    );

    renderPortal();

    await waitFor(() =>
      expect(
        header().getByText("Dados do ERP de 24/11 às 10h05"),
      ).toBeVisible(),
    );
  });
});
