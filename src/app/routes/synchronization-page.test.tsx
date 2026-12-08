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

import { portalRoutes } from "../router";
import { PortalClientsContext } from "../session/portal-clients";

const origin = "http://localhost:3001";
const runUrl = `${origin}/api/v1/erp-sync/run`;
const runsUrl = `${origin}/api/v1/erp-sync/runs`;
const statusUrl = `${origin}/api/v1/erp-sync/status`;

type Role = "SELLER" | "MANAGER" | "FINANCE" | "ADMIN";

function renderSync(role: Role = "ADMIN") {
  const cache = createQueryClient();
  cache.setDefaultOptions({
    queries: { ...cache.getDefaultOptions().queries, retryDelay: 0 },
  });
  cache.setQueryData(sessionQueryKey, {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    email: "admin@example.test",
    role,
  });
  writeSessionToken("admin-token");
  const clients = {
    publicClient: createApiClient({ baseUrl: origin }),
    protectedClient: createApiClient({
      baseUrl: origin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  };
  const router = createMemoryRouter(portalRoutes, {
    initialEntries: ["/sincronizacao"],
  });
  render(
    <QueryClientProvider client={cache}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return router;
}

const completedRun = {
  id: 2,
  kind: "erp_sync",
  startedAt: "2026-12-05T13:40:00.000Z",
  endedAt: "2026-12-05T13:42:00.000Z",
  result: "completed",
  failureKind: null,
  failureHttpStatus: null,
  recordsSaved: { customers: 100, products: 15, receivables: 5, total: 120 },
  rateLimitWaits: 0,
  outageRetries: 0,
};
const failedRun = {
  ...completedRun,
  id: 1,
  startedAt: "2026-12-05T10:00:00.000Z",
  result: "failed",
  failureKind: "unavailable",
  failureHttpStatus: 503,
  recordsSaved: { customers: 1, products: 0, receivables: 0, total: 1 },
};

function serveRuns(items: unknown[] = [completedRun, failedRun]) {
  const reads: string[] = [];
  server.use(
    http.get(runsUrl, ({ request }) => {
      reads.push(request.headers.get("Authorization") ?? "");
      return HttpResponse.json({ items, page: 1, pageSize: 10, total: 2 });
    }),
  );
  return reads;
}

function serveStatus() {
  const reads: number[] = [];
  server.use(
    http.get(statusUrl, () => {
      reads.push(Date.now());
      // The first read is older; a read after the round shows the new one.
      return HttpResponse.json({
        lastSucceededAt:
          reads.length === 1
            ? "2026-12-05T12:00:00.000Z"
            : "2026-12-05T13:42:00.000Z",
        lastAttemptAt: "2026-12-05T13:42:00.000Z",
        lastOutcome: "completed",
        lastFailureKind: null,
        cooldownUntil: null,
      });
    }),
  );
  return reads;
}

function serveRun(body: unknown, status = 200, hold?: Promise<void>) {
  const posts: (string | null)[] = [];
  server.use(
    http.post(runUrl, async ({ request }) => {
      posts.push(request.headers.get("Authorization"));
      await hold;
      return HttpResponse.json(body as object, { status });
    }),
  );
  return posts;
}

/** A row's cells, without the titles shown only on narrow screens. */
function cellValues(row: HTMLElement) {
  return within(row)
    .getAllByRole("cell")
    .map((cell) => {
      const copy = cell.cloneNode(true) as HTMLElement;
      copy
        .querySelectorAll("[data-mobile-label]")
        .forEach((label) => label.remove());
      return copy.textContent;
    });
}

afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
});

describe("synchronization page", () => {
  it("lists the latest runs with kind, Recife start, result and saved records", async () => {
    const reads = serveRuns();
    renderSync();
    expect(screen.getByText("Administração · ERP")).toBeVisible();
    expect(
      screen.getByText(
        "Rode uma sincronização com o ERP e confira as 10 últimas execuções.",
      ),
    ).toBeVisible();
    const runs = await screen.findByRole("table", {
      name: "Últimas execuções",
    });
    expect(
      within(runs)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Execução", "Início", "Resultado", "Registros"]);
    const items = within(runs).getAllByRole("row").slice(1);
    expect(items).toHaveLength(2);
    expect(items.map(cellValues)).toEqual([
      [
        "Sincronização do ERP",
        "05/12 às 10h40",
        "Concluída",
        "120 registros salvos",
      ],
      [
        "Sincronização do ERP",
        "05/12 às 07h00",
        "Falhou",
        "1 registro salvoo ERP está fora do ar",
      ],
    ]);
    expect(items.map((item) => item.getAttribute("data-attention"))).toEqual([
      null,
      "true",
    ]);
    for (const [item, label, icon] of [
      [items[0], "Concluída", "check"],
      [items[1], "Falhou", "alert"],
    ] as const) {
      expect(
        within(item)
          .getByText(label)
          .parentElement?.querySelector("svg[aria-hidden=true]"),
      ).toHaveAttribute("data-icon", icon);
    }
    expect(reads).toEqual(["Bearer admin-token"]);
  });

  it("says when no run was recorded", async () => {
    serveRuns([]);
    renderSync();
    expect(
      await screen.findByText("Nenhuma execução registrada."),
    ).toBeVisible();
  });

  it("shows a runs failure with retry and keeps Sincronizar agora usable", async () => {
    let attempts = 0;
    server.use(
      http.get(runsUrl, () => {
        attempts += 1;
        return attempts <= 2
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json({ items: [], page: 1, pageSize: 10, total: 0 });
      }),
    );
    renderSync();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Não foi possível carregar as execuções.");
    expect(
      screen.getByRole("button", { name: "Sincronizar agora" }),
    ).not.toHaveAttribute("aria-disabled");
    await userEvent.click(
      within(alert).getByRole("button", { name: "Tentar novamente" }),
    );
    expect(
      await screen.findByText("Nenhuma execução registrada."),
    ).toBeVisible();
  });

  it("runs one round, stays unavailable while it runs and refreshes status and runs", async () => {
    const runReads = serveRuns();
    const statusReads = serveStatus();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const posts = serveRun({ status: "completed" }, 200, held);
    renderSync();
    await screen.findByRole("table", { name: "Últimas execuções" });
    await waitFor(() => expect(statusReads).toHaveLength(1));
    const banner = screen.getByRole("banner");
    await waitFor(() => expect(banner).toHaveTextContent("05/12 às 09h00"));

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Sincronizar agora" }));
    const runningButton = await screen.findByRole("button", {
      name: "Sincronizando…",
    });
    expect(runningButton).toHaveAttribute("aria-disabled", "true");
    await user.click(runningButton);
    await waitFor(() => expect(posts).toEqual(["Bearer admin-token"]));

    release();
    expect(await screen.findByText("Sincronização concluída.")).toHaveAttribute(
      "role",
      "status",
    );
    expect(
      screen.getByRole("button", { name: "Sincronizar agora" }),
    ).not.toHaveAttribute("aria-disabled");
    expect(posts).toHaveLength(1);
    await waitFor(() => expect(runReads).toHaveLength(2));
    await waitFor(() => expect(statusReads).toHaveLength(2));
    await waitFor(() => expect(banner).toHaveTextContent("05/12 às 10h42"));
  });

  it.each([
    [
      { status: "cooling_down", until: "2026-12-05T18:40:00.000Z" },
      200,
      "O ERP pediu uma pausa. Aguarde até 15:40 para sincronizar de novo.",
    ],
    [
      { status: "interrupted" },
      200,
      "Sincronização interrompida antes do fim. Os dados salvos até ali foram mantidos.",
    ],
    [
      { status: "already_running" },
      409,
      "Já há uma sincronização em andamento. Aguarde ela terminar.",
    ],
    [
      { status: "failed", kind: "unavailable" },
      502,
      "A sincronização falhou: o ERP está fora do ar. Tente novamente em alguns minutos.",
    ],
    [{ title: "Forbidden" }, 403, "Você não tem permissão para sincronizar."],
    [
      { title: "Internal", detail: "private detail" },
      500,
      "Não foi possível sincronizar agora. Tente novamente em instantes.",
    ],
  ])("explains the answer %o (%i)", async (body, status, message) => {
    // Noon in Recife on the day of the pause; only the clock is fixed.
    vi.useFakeTimers({
      toFake: ["Date"],
      now: new Date("2026-12-05T15:00:00Z"),
    });
    const runReads = serveRuns();
    serveRun(body, status);
    renderSync();
    await screen.findByRole("table", { name: "Últimas execuções" });
    await userEvent.click(
      screen.getByRole("button", { name: "Sincronizar agora" }),
    );
    expect(await screen.findByText(message)).toHaveAttribute("role", "status");
    expect(screen.queryByText(/private detail/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sincronizar agora" }),
    ).not.toHaveAttribute("aria-disabled");
    await waitFor(() => expect(runReads).toHaveLength(2));
  });

  it("explains a request that cannot reach the API", async () => {
    serveRuns();
    server.use(http.post(runUrl, () => HttpResponse.error()));
    renderSync();
    await screen.findByRole("table", { name: "Últimas execuções" });
    await userEvent.click(
      screen.getByRole("button", { name: "Sincronizar agora" }),
    );
    expect(
      await screen.findByText(
        "Não foi possível sincronizar agora. Tente novamente em instantes.",
      ),
    ).toBeVisible();
  });

  it.each(["SELLER", "MANAGER", "FINANCE"] as const)(
    "denies %s the page and its run action",
    (role) => {
      renderSync(role);
      expect(
        screen.getByRole("heading", {
          level: 1,
          name: "Você não tem acesso a esta página",
        }),
      ).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Sincronizar agora" }),
      ).not.toBeInTheDocument();
    },
  );
});
