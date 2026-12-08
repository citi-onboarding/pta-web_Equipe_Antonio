import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ErpSyncStatusBadge } from "@/features/erp-sync-status/components/erp-sync-status-badge";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import { AppLayout } from "./app-layout";
import { landingByRole } from "../navigation";
import type { PortalUser } from "../navigation";
import { portalRoutes } from "../router";
import { PortalClientsContext } from "../session/portal-clients";

const apiOrigin = "http://localhost:3001";
const statusUrl = `${apiOrigin}/api/v1/erp-sync/status`;
const minute = 60_000;
const interval = 5 * minute;
const observedAt = "2026-11-24T14:30:00Z";
const timestamp = "2026-11-24T13:40:00Z";
const fresh = "ERP sincronizado hoje às 10:40";
const loading = "Consultando sincronização do ERP…";
const unavailable = "Não foi possível consultar a sincronização do ERP";
const empty = "Nenhuma sincronização do ERP concluída";
const seller: PortalUser = {
  id: "7d9f6c2a-1b3e-4f5a-8c7d-6e5f4a3b2c1d",
  role: "SELLER",
  email: "seller@example.test",
};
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

/** An instant on 24/11 in Recife time, written as `HH:mm:ss(.SSS)`. */
function at(time: string) {
  return Date.parse(`2026-11-24T${time}-03:00`);
}

function protectedClient(token = "test-session", timeoutMs?: number) {
  return createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: `Bearer ${token}` }),
    timeoutMs,
  });
}

function withoutRetryDelay(queryClient: ReturnType<typeof createQueryClient>) {
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  return queryClient;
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
    onSignOut: () => {},
    signingOut: false,
    erpSyncClient: protectedClient(token, timeoutMs),
  };
  withoutRetryDelay(queryClient);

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

/** Renders the badge alone with a scheduler interval other than the default. */
function renderBadge(syncIntervalMinutes: number) {
  return render(
    <QueryClientProvider client={withoutRetryDelay(createQueryClient())}>
      <header>
        <ErpSyncStatusBadge
          client={protectedClient()}
          syncIntervalMinutes={syncIntervalMinutes}
        />
      </header>
    </QueryClientProvider>,
  );
}

/**
 * Simulates the back-end scheduler: a round starts at every multiple of
 * `everyMinutes` and succeeds `durationMinutes` later, except the failed ones.
 * `hold` can delay the answer to a given request (0-based).
 */
function serveScheduler({
  everyMinutes,
  durationMinutes,
  failedRounds = [],
  hold,
}: {
  everyMinutes: number;
  durationMinutes: number;
  failedRounds?: string[];
  hold?: (request: number) => Promise<void> | undefined;
}) {
  const period = everyMinutes * minute;
  const duration = durationMinutes * minute;
  const failed = new Set(failedRounds.map(at));
  const requestedAt: number[] = [];

  server.use(
    http.get(statusUrl, async () => {
      const now = Date.now();
      requestedAt.push(now);
      await hold?.(requestedAt.length - 1);
      let round = Math.floor(now / period) * period;
      while (failed.has(round) || round + duration > now) round -= period;
      return HttpResponse.json(
        status(new Date(round + duration).toISOString()),
      );
    }),
  );
  return requestedAt;
}

function header() {
  return within(screen.getByRole("banner"));
}

async function advance(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

async function expectStatusWithFakeTimers(label: string) {
  await vi.waitFor(() =>
    expect(header().getByRole("status")).toHaveTextContent(label),
  );
}

/** The whole badge text, as a screen reader announces it. */
async function expectBadgeText(text: string) {
  await vi.waitFor(() =>
    expect(header().getByRole("status").textContent).toBe(text),
  );
}

/** Advances the clock minute by minute and lists every warning shown. */
async function warningsDuring(ms: number) {
  const warnings: string[] = [];
  for (let elapsed = 0; elapsed < ms; elapsed += minute) {
    await advance(Math.min(minute, ms - elapsed));
    const text = header().getByRole("status").textContent ?? "";
    if (text.includes("Dados do ERP de")) {
      warnings.push(`${new Date(Date.now()).toISOString()}: ${text}`);
    }
  }
  return warnings;
}

function expectNoWarning() {
  expect(header().queryByText(/Dados do ERP de/)).not.toBeInTheDocument();
}

function changeVisibility(hidden: boolean) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: hidden ? "hidden" : "visible",
  });
  // Browsers bubble this event to window, where TanStack Query listens.
  document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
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

      renderPortal({ user: { ...seller, email: "user@example.test", role } });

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
      header().queryByText(/ERP sincronizado|Dados do ERP de/),
    ).not.toBeInTheDocument();
  });

  it("reports no completed synchronization even if a failed attempt exists", async () => {
    server.use(http.get(statusUrl, () => HttpResponse.json(status(null))));

    renderPortal();

    expect(await header().findByText(empty)).toBeVisible();
    expect(
      header().queryByText(/ERP sincronizado|Dados do ERP de/),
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

  it("keeps one five-minute polling sequence through navigation and tab visibility", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(observedAt));
    const responses = [
      timestamp,
      "2026-11-24T14:34:00Z",
      "2026-11-24T14:40:00Z",
      "2026-11-24T14:45:00Z",
    ];
    const requestedAt: number[] = [];
    server.use(
      http.get(statusUrl, () => {
        const next = responses[Math.min(requestedAt.length, 3)];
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
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 11:34");
    expect(requestedAt).toHaveLength(2);
    expect(requestedAt[1] - requestedAt[0]).toBeGreaterThanOrEqual(interval);

    // Back within five minutes: the answer is recent, so the polling restarts.
    await act(() => changeVisibility(true));
    await advance(2 * minute);
    const shortReturn = Date.now();
    await act(() => changeVisibility(false));
    await advance(interval - 1);
    expect(requestedAt).toHaveLength(2);
    await advance(1);
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 11:40");
    expect(requestedAt[2] - shortReturn).toBe(interval);

    // Back after five minutes: the portal asks at once, then every five minutes.
    await act(() => changeVisibility(true));
    await advance(2 * interval + 90_000);
    expect(requestedAt).toHaveLength(3);
    const longReturn = Date.now();
    await act(() => changeVisibility(false));
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 11:45");
    expect(requestedAt).toHaveLength(4);
    expect(requestedAt[3]).toBe(longReturn);
    // The single sequence goes on five minutes after that answer.
    await advance(interval - 1_000);
    expect(requestedAt).toHaveLength(4);
    await advance(1_000);
    await vi.waitFor(() => expect(requestedAt).toHaveLength(5));
    expect(requestedAt[4] - requestedAt[3]).toBeGreaterThanOrEqual(interval);
  });

  it("does not issue status requests without a session", async () => {
    vi.useFakeTimers();
    const requests = vi.fn(() => HttpResponse.json(status()));
    server.use(http.get(statusUrl, requests));
    const router = createMemoryRouter(portalRoutes, {
      initialEntries: ["/clientes"],
    });
    render(
      <QueryClientProvider client={createQueryClient()}>
        <PortalClientsContext.Provider
          value={{
            publicClient: createApiClient({ baseUrl: apiOrigin }),
            protectedClient: protectedClient(),
          }}
        >
          <RouterProvider router={router} />
        </PortalClientsContext.Provider>
      </QueryClientProvider>,
    );

    await advance(2 * interval);
    // No token in the tab: the guard sends the visitor to the sign-in page.
    expect(router.state.location.pathname).toBe("/entrar");
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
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
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 11:50");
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
        await header().findByText("ERP sincronizado hoje às 23:05"),
      ).toBeVisible();
    },
  );

  it("turns today's time into a date by itself at midnight in Recife", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at("23:52:00"));
    const requestedAt: number[] = [];
    server.use(
      http.get(statusUrl, () => {
        requestedAt.push(Date.now());
        return HttpResponse.json(status("2026-11-24T23:50:00-03:00"));
      }),
    );

    renderPortal();
    await expectBadgeText("ERP sincronizado hoje às 23:50");
    await advance(at("23:59:59.999") - Date.now());
    await expectBadgeText("ERP sincronizado hoje às 23:50");
    const requests = requestedAt.length;

    await advance(1);
    expect(header().getByRole("status").textContent).toBe(
      "ERP sincronizado em 24/11 às 23:50",
    );
    expect(requestedAt).toHaveLength(requests);
  });

  it("shows a decorative mark only while the data is up to date", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(observedAt));
    server.use(http.get(statusUrl, () => HttpResponse.json(status())));

    renderPortal();
    const badge = header().getByRole("status");
    expect(badge.querySelector(".ui-live-dot")).toBeNull();
    await expectStatusWithFakeTimers(fresh);
    expect(badge.querySelector(".ui-live-dot")).toHaveAttribute(
      "aria-hidden",
      "true",
    );

    // 10h40 plus the 75-minute limit has passed: the warning replaces the mark.
    await advance(30 * minute);
    await expectStatusWithFakeTimers("Dados do ERP de 24/11 às 10h40");
    expect(badge.querySelector(".ui-live-dot")).toBeNull();
  });

  it("accepts six fractional digits and checks the limit at millisecond precision", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-24T14:54:55Z"));
    const requestedAt: number[] = [];
    server.use(
      http.get(statusUrl, () => {
        requestedAt.push(Date.now());
        const instant =
          requestedAt.length <= 2
            ? "2026-11-24T13:40:00.123456Z"
            : "2026-11-24T14:58:00Z";
        return HttpResponse.json(status(instant));
      }),
    );

    renderPortal();
    await expectStatusWithFakeTimers(fresh);
    // 13:40:00.123 plus the 75-minute limit is 14:55:00.123.
    await advance(Date.parse("2026-11-24T14:55:00.123Z") - Date.now());
    expect(requestedAt).toHaveLength(1);
    expect(header().getByText(fresh)).toBeVisible();
    await advance(1);
    await expectStatusWithFakeTimers("Dados do ERP de 24/11 às 10h40");
    expect(requestedAt[1]).toBe(Date.parse("2026-11-24T14:55:00.124Z"));

    await advance(interval);
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 11:58");
  });

  it("says in words that the data is out of date for a success at 10h05 viewed at 11h30", async () => {
    vi.setSystemTime(new Date(observedAt));
    server.use(
      http.get(statusUrl, () =>
        HttpResponse.json(status("2026-11-24T13:05:00Z")),
      ),
    );

    renderPortal();

    await expectBadgeText("Dados do ERP de 24/11 às 10h05 · desatualizados");
    const badge = header().getByRole("status");
    expect(badge).not.toHaveTextContent("⚠");
    // The warning icon is drawn in the text color and hidden from assistive technology.
    const icon = badge.querySelector("svg");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toHaveAttribute("stroke", "currentColor");
  });
});

describe("Late ERP synchronization rounds", () => {
  it("never warns while hourly rounds finish within three minutes", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at("13:05:00"));
    const requestedAt = serveScheduler({
      everyMinutes: 60,
      durationMinutes: 3,
    });

    renderPortal();
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 13:03");

    expect(await warningsDuring(6 * 60 * minute)).toEqual([]);
    expect(header().getByText("ERP sincronizado hoje às 19:03")).toBeVisible();
    // Healthy rounds need no extra request beyond the five-minute polling.
    expect(requestedAt).toHaveLength(1 + 72);
  });

  it("warns at 14h17, and not before, when the 14h round fails after a success at 13h02", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at("13:05:00"));
    const requestedAt = serveScheduler({
      everyMinutes: 60,
      durationMinutes: 2,
      failedRounds: ["14:00:00"],
    });

    renderPortal();
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 13:02");

    expect(await warningsDuring(at("14:17:00") - Date.now())).toEqual([]);
    expect(header().getByText("ERP sincronizado hoje às 13:02")).toBeVisible();
    await advance(1);
    await expectStatusWithFakeTimers("Dados do ERP de 24/11 às 13h02");
    // The portal asks the API at the limit instead of waiting for the next poll.
    const [lastPoll, check] = requestedAt.slice(-2);
    expect(check).toBe(at("14:17:00.001"));
    expect(check - lastPoll).toBeLessThan(interval);

    await advance(at("15:03:00") - Date.now());
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 15:02");
    expectNoWarning();
  });

  it("keeps the normal state when a refresh fails before the limit and warns when the check at the limit fails", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at("14:10:00"));
    const atLimit = Promise.withResolvers<void>();
    const requestedAt: number[] = [];
    server.use(
      http.get(statusUrl, async () => {
        requestedAt.push(Date.now());
        const request = requestedAt.length;
        if (request === 1) {
          return HttpResponse.json(status("2026-11-24T13:02:00-03:00"));
        }
        if (request === 4) await atLimit.promise;
        if (request <= 5) return new HttpResponse(null, { status: 503 });
        return HttpResponse.json(status("2026-11-24T14:20:00-03:00"));
      }),
    );

    renderPortal();
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 13:02");

    // 14h15: the refresh and its retry fail before the limit.
    await advance(interval);
    await expectBadgeText(`ERP sincronizado hoje às 13:02. ${unavailable}`);
    expectNoWarning();

    // 14h17: the check at the limit is still waiting for the API.
    await advance(at("14:17:00.001") - Date.now());
    expect(requestedAt).toHaveLength(4);
    expect(requestedAt[3]).toBe(at("14:17:00.001"));
    expectNoWarning();

    // The check and its retry fail: the API could not confirm a newer round.
    atLimit.resolve();
    await expectBadgeText(
      `Dados do ERP de 24/11 às 13h02 · desatualizados. ${unavailable}`,
    );
    expect(requestedAt).toHaveLength(5);

    // The next poll succeeds and clears both the warning and the error.
    await advance(interval);
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 14:20");
    expectNoWarning();
    expect(header().queryByText(unavailable)).not.toBeInTheDocument();
  });

  it("does not warn from an outdated answer when the tab returns at 13h30 after the server synchronized", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at("12:10:00"));
    const answer = Promise.withResolvers<void>();
    const requestedAt = serveScheduler({
      everyMinutes: 60,
      durationMinutes: 3,
      hold: (request) => (request === 1 ? answer.promise : undefined),
    });

    renderPortal();
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 12:03");
    await act(() => changeVisibility(true));
    await advance(at("13:30:00") - Date.now());
    expect(requestedAt).toHaveLength(1);

    // The cached 12h03 is past the limit, but it was obtained before it.
    await act(() => changeVisibility(false));
    expectNoWarning();
    await vi.waitFor(() => expect(requestedAt).toHaveLength(2));
    expect(requestedAt[1]).toBe(at("13:30:00"));
    expect(header().getByText("ERP sincronizado hoje às 12:03")).toBeVisible();
    expectNoWarning();

    answer.resolve();
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 13:03");
    expectNoWarning();
  });

  it("warns right after the tab returns if the API confirms the missing round", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at("14:15:00"));
    const requestedAt = serveScheduler({
      everyMinutes: 60,
      durationMinutes: 2,
      failedRounds: ["14:00:00"],
    });

    renderPortal();
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 13:02");
    await act(() => changeVisibility(true));
    await advance(3 * minute);
    expectNoWarning();
    expect(requestedAt).toHaveLength(1);

    // The answer from 14h15 is under five minutes old but predates the limit.
    const returnedAt = Date.now();
    await act(() => changeVisibility(false));
    await expectStatusWithFakeTimers("Dados do ERP de 24/11 às 13h02");
    expect(requestedAt).toHaveLength(2);
    expect(requestedAt[1]).toBe(returnedAt);
    expect(requestedAt[1] - requestedAt[0]).toBeLessThan(interval);
  });

  it("uses a 45-minute limit when the scheduler runs every 30 minutes", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at("13:05:00"));
    const requestedAt = serveScheduler({
      everyMinutes: 30,
      durationMinutes: 2,
      failedRounds: ["13:30:00"],
    });

    renderBadge(30);
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 13:02");

    expect(await warningsDuring(at("13:47:00") - Date.now())).toEqual([]);
    await advance(1);
    await expectStatusWithFakeTimers("Dados do ERP de 24/11 às 13h02");
    expect(requestedAt.at(-1)).toBe(at("13:47:00.001"));
  });

  it("never warns during healthy six-hour rounds with a 360-minute interval", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at("09:05:00"));
    serveScheduler({ everyMinutes: 360, durationMinutes: 3 });

    renderBadge(360);
    await expectStatusWithFakeTimers("ERP sincronizado hoje às 09:03");

    expect(await warningsDuring(7 * 60 * minute)).toEqual([]);
    expect(header().getByText("ERP sincronizado hoje às 15:03")).toBeVisible();
  });
});
