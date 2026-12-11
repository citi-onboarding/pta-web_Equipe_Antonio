import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { customerRecordFixture } from "@/features/customer-lookup/__tests__/customer-fixtures";
import { createApiCustomerLookupSource } from "@/features/customer-lookup/api/customer-lookup-source";
import {
  customerRecordQueryOptions,
  customerRecentQueryOptions,
  customerSearchQueryOptions,
} from "@/features/customer-lookup/queries/customer-lookup-queries";
import { createApiClient } from "@/shared/lib/api/create-client";
import { readSessionToken } from "@/shared/lib/session-token";
import { keepPortalMenuOpen, openAccount } from "@/shared/testing/portal-shell";
import { server } from "@/shared/testing/msw/server";

import type { PortalRole } from "../navigation";
import { PortalClientsContext } from "../session/portal-clients";
import { main, renderPortal } from "../testing/portal-harness";
import { CustomerDetailPage } from "./customer-detail-page";

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      VITE_CUSTOMER_LOOKUP_SOURCE: "api",
      VITE_ORDERS_SOURCE: "example",
    },
  };
});

const origin = "http://localhost:3001";
const recordUrl = `${origin}/api/v1/customers/:code`;
const refreshUrl = `${recordUrl}/refresh`;
const problems = "https://node-boilerplate.dev/problems";

const refreshButton = () => screen.getByRole("button", { name: "Atualizar" });
const outcome = () => screen.getByRole("status");
const oldTime = "Dados de 07/12 às 10h00";
const newTime = "Dados de 07/12 às 10h05";
const succeeded = "Atualizado às 10h05";
const failed =
  "Não foi possível atualizar agora. Mostrando dados de 07/12 às 10h00";

function record(patch: Record<string, unknown> = {}) {
  return {
    ...customerRecordFixture(),
    code: "A",
    companyName: "Comercial Surubim",
    openCents: 1_600_000,
    overdueCents: 0,
    availableCents: 3_400_000,
    overdueReceivables: [],
    newOrder: { allowed: true, reasons: [] },
    dataAsOf: "2026-12-07T13:00:00.000Z",
    ...patch,
  };
}

function refreshed(patch: Record<string, unknown> = {}) {
  return {
    ...record({
      openCents: 1_000_000,
      availableCents: 4_000_000,
      dataAsOf: "2026-12-07T13:05:00.000Z",
    }),
    refreshedAt: "2026-12-07T13:05:00.000Z",
    ...patch,
  };
}

const other = () =>
  record({
    code: "B",
    companyName: "Elétrica Moxotó",
    availableCents: 1_200_000,
    dataAsOf: "2026-12-07T12:00:00.000Z",
  });

function hold() {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  return { released, release };
}

/** Serves the record reads; `answers` replaces them from the second on. */
function serveReads(
  answers: (() => Response)[] = [],
  first: object = record(),
) {
  const reads: string[] = [];
  server.use(
    http.get(recordUrl, ({ params }) => {
      const code = String(params.code);
      reads.push(code);
      if (code === "B") return HttpResponse.json(other());
      const next = reads.filter((read) => read === "A").length - 2;
      return next >= 0 && answers[next]
        ? answers[next]()
        : HttpResponse.json(first);
    }),
  );
  return reads;
}

function serveRefresh(answer: () => Response | Promise<Response>) {
  const refreshes: string[] = [];
  server.use(
    http.post(refreshUrl, ({ params }) => {
      refreshes.push(String(params.code));
      return answer();
    }),
  );
  return refreshes;
}

async function openRecord(role: PortalRole = "SELLER") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0, staleTime: 60_000 } },
  });
  const protectedClient = createApiClient({ baseUrl: origin });
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider
        value={{ protectedClient, publicClient: protectedClient }}
      >
        <MemoryRouter initialEntries={["/clientes/A"]}>
          <Link to="/clientes/A">abrir A</Link>
          <Link to="/clientes/B">abrir B</Link>
          <Routes>
            <Route
              path="/clientes/:code"
              element={<CustomerDetailPage role={role} userId="user" />}
            />
          </Routes>
        </MemoryRouter>
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "Comercial Surubim" });
  return queryClient;
}

async function announced(text: string) {
  await waitFor(() => expect(outcome()).toHaveTextContent(text));
  expect(outcome().textContent).toBe(text);
}

/** Lets an already released answer reach the screen. */
const settle = () => act(() => delay(50));

afterEach(() => {
  vi.useRealTimers();
  onlineManager.setOnline(true);
  sessionStorage.clear();
  localStorage.clear();
});

describe("manual customer refresh", () => {
  it("S3-40-A1 ends the session on a refresh 401 without announcing a generic failure", async () => {
    serveReads();
    const refreshes = serveRefresh(() =>
      HttpResponse.json({}, { status: 401 }),
    );
    renderPortal("SELLER", "/clientes/A");
    await screen.findByRole("heading", { name: "Comercial Surubim" });
    const announcements: string[] = [];
    const observer = new MutationObserver((entries) => {
      for (const { addedNodes } of entries) {
        for (const node of addedNodes)
          announcements.push(node.textContent ?? "");
      }
    });
    observer.observe(screen.getByRole("main"), {
      childList: true,
      subtree: true,
    });
    try {
      fireEvent.click(main().getByRole("button", { name: "Atualizar" }));
      expect(
        await screen.findByRole("heading", { name: "Entrar" }),
      ).toBeVisible();
      expect(readSessionToken()).toBeNull();
      expect(refreshes).toEqual(["A"]);
      expect(announcements.join(" ")).not.toContain(
        "Não foi possível atualizar",
      );
      expect(
        screen.queryByText(/Não foi possível atualizar/),
      ).not.toBeInTheDocument();
    } finally {
      observer.disconnect();
    }
  });

  it("keeps the stored record when an unexpected refresh conflict arrives", async () => {
    const reads = serveReads();
    serveRefresh(() =>
      HttpResponse.json({ status: "already_running" }, { status: 409 }),
    );
    await openRecord();

    fireEvent.click(refreshButton());

    await announced(failed);
    expect(screen.getByText(oldTime)).toBeVisible();
    expect(reads).toEqual(["A"]);
  });

  it.each([200, 401, 503])(
    "S3-40-A1 keeps a late refresh %i out of the next seller's session",
    async (status) => {
      keepPortalMenuOpen();
      const pending = hold();
      const received = hold();
      const secondSeller = {
        id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f71",
        email: "second@example.test",
        role: "SELLER",
      };
      const reads: (string | null)[] = [];
      const secondRecord = record({ companyName: "Ficha da segunda sessão" });
      const firstRefresh = refreshed({
        companyName: "Atualização da primeira sessão",
      });
      server.use(
        http.get(recordUrl, ({ request }) => {
          const authorization = request.headers.get("authorization");
          if (request.url.endsWith("/customers/A")) reads.push(authorization);
          if (authorization === "Bearer second-token")
            return HttpResponse.json(secondRecord);
          if (authorization === "Bearer token")
            return HttpResponse.json(record());
          return HttpResponse.json({}, { status: 401 });
        }),
        http.post(refreshUrl, async ({ request }) => {
          if (request.headers.get("authorization") !== "Bearer token")
            return HttpResponse.json({}, { status: 401 });
          received.release();
          await pending.released;
          if (status === 401) return HttpResponse.json({}, { status });
          if (status === 503)
            return HttpResponse.json(
              {
                type: `${problems}/customer-refresh-unavailable`,
                record: firstRefresh,
              },
              { status },
            );
          return HttpResponse.json(firstRefresh);
        }),
        http.get(`${origin}/api/v1/customers/recent`, () =>
          HttpResponse.json({ customers: [] }),
        ),
        http.post(
          `${origin}/api/v1/auth/logout`,
          () => new HttpResponse(null, { status: 204 }),
        ),
        http.post(`${origin}/api/v1/auth/login`, () =>
          HttpResponse.json({ token: "second-token", user: secondSeller }),
        ),
      );
      const user = userEvent.setup();
      const { queryClient, router } = renderPortal("SELLER", "/clientes/A");
      const source = createApiCustomerLookupSource(
        createApiClient({ baseUrl: origin }),
      );
      const { queryKey } = customerRecordQueryOptions(source, "A");
      try {
        await user.click(
          await screen.findByRole("button", { name: "Atualizar" }),
        );
        await received.released;
        const [mutation] = queryClient.getMutationCache().getAll();
        expect(mutation.state.status).toBe("pending");

        await user.click(await openAccount());
        await screen.findByRole("heading", { name: "Entrar" });
        await user.type(
          screen.getByRole("textbox", { name: "E-mail" }),
          secondSeller.email,
        );
        await user.type(screen.getByLabelText("Senha"), "synthetic-password");
        await user.click(screen.getByRole("button", { name: "Entrar" }));
        await screen.findByRole("heading", { name: "Clientes" });
        await act(() => router.navigate("/clientes/A"));
        expect(
          await main().findByRole("heading", {
            name: secondRecord.companyName,
          }),
        ).toBeVisible();
        expect(reads).toEqual(["Bearer token", "Bearer second-token"]);

        pending.release();
        await waitFor(() =>
          expect(mutation.state.status).toBe(
            status === 200 ? "success" : "error",
          ),
        );
        expect(readSessionToken()).toBe("second-token");
        expect(queryClient.getQueryData(queryKey)).toMatchObject({
          companyName: secondRecord.companyName,
          availableCents: secondRecord.availableCents,
          dataAsOf: secondRecord.dataAsOf,
        });
        expect(
          main().getByRole("heading", { name: secondRecord.companyName }),
        ).toBeVisible();
        expect(
          main().queryByText(firstRefresh.companyName),
        ).not.toBeInTheDocument();
      } finally {
        pending.release();
      }
    },
  );

  /** The first session's refresh of A is held until `pending.release()`. */
  function serveHeldRefreshAcrossSessions() {
    const pending = hold();
    const received = hold();
    const firstRefresh = refreshed({
      companyName: "Atualização da primeira sessão",
      titles: [
        {
          number: 917,
          amountCents: 123_400,
          issuedOn: "2026-11-02",
          dueOn: "2026-12-02",
          paidOn: null,
        },
      ],
    });
    server.use(
      http.get(recordUrl, ({ request }) => {
        const authorization = request.headers.get("authorization");
        if (authorization === "Bearer token")
          return HttpResponse.json(record());
        if (authorization === "Bearer second-token")
          return HttpResponse.json({}, { status: 404 });
        return HttpResponse.json({}, { status: 401 });
      }),
      http.post(refreshUrl, async ({ request }) => {
        if (request.headers.get("authorization") !== "Bearer token")
          return HttpResponse.json({}, { status: 401 });
        received.release();
        await pending.released;
        return HttpResponse.json(firstRefresh);
      }),
      http.get(`${origin}/api/v1/customers/recent`, () =>
        HttpResponse.json({ customers: [] }),
      ),
      http.post(
        `${origin}/api/v1/auth/logout`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    return { pending, received, firstRefresh };
  }

  it("S3-40-A1 keeps a late refresh out of the cache when the next seller has no access to the customer", async () => {
    keepPortalMenuOpen();
    const { pending, received, firstRefresh } =
      serveHeldRefreshAcrossSessions();
    const secondSeller = {
      id: "7a1d2c3b-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
      email: "other-portfolio@example.test",
      role: "SELLER",
    };
    server.use(
      http.post(`${origin}/api/v1/auth/login`, () =>
        HttpResponse.json({ token: "second-token", user: secondSeller }),
      ),
    );
    const user = userEvent.setup();
    const { queryClient, router } = renderPortal("SELLER", "/clientes/A");
    const source = createApiCustomerLookupSource(
      createApiClient({ baseUrl: origin }),
    );
    const { queryKey } = customerRecordQueryOptions(source, "A");
    try {
      await user.click(
        await screen.findByRole("button", { name: "Atualizar" }),
      );
      await received.released;
      const [mutation] = queryClient.getMutationCache().getAll();

      await user.click(await openAccount());
      await screen.findByRole("heading", { name: "Entrar" });
      await user.type(
        screen.getByRole("textbox", { name: "E-mail" }),
        secondSeller.email,
      );
      await user.type(screen.getByLabelText("Senha"), "synthetic-password");
      await user.click(screen.getByRole("button", { name: "Entrar" }));
      await screen.findByRole("heading", { name: "Clientes" });
      await act(() => router.navigate("/clientes/A"));
      expect(
        await main().findByText("Cliente não encontrado na sua carteira."),
      ).toBeVisible();

      pending.release();
      await waitFor(() => expect(mutation.state.status).toBe("success"));
      await settle();
      expect(queryClient.getQueryData(queryKey)).toBeUndefined();
      expect(
        main().getByText("Cliente não encontrado na sua carteira."),
      ).toBeVisible();
      for (const text of [firstRefresh.companyName, "R$ 1.234,00", "917"])
        expect(main().queryByText(text)).not.toBeInTheDocument();
    } finally {
      pending.release();
    }
  });

  it("S3-40-A1 keeps a late refresh out of the cache after signing out", async () => {
    keepPortalMenuOpen();
    const { pending, received } = serveHeldRefreshAcrossSessions();
    const user = userEvent.setup();
    const { queryClient } = renderPortal("SELLER", "/clientes/A");
    const source = createApiCustomerLookupSource(
      createApiClient({ baseUrl: origin }),
    );
    const { queryKey } = customerRecordQueryOptions(source, "A");
    try {
      await user.click(
        await screen.findByRole("button", { name: "Atualizar" }),
      );
      await received.released;
      const [mutation] = queryClient.getMutationCache().getAll();

      await user.click(await openAccount());
      await screen.findByRole("heading", { name: "Entrar" });
      expect(readSessionToken()).toBeNull();

      pending.release();
      await waitFor(() => expect(mutation.state.status).toBe("success"));
      await settle();
      expect(queryClient.getQueryData(queryKey)).toBeUndefined();
    } finally {
      pending.release();
    }
  });

  it("shows the data time, then the refreshed figures without reading again", async () => {
    const reads = serveReads();
    const refreshes = serveRefresh(() => HttpResponse.json(refreshed()));
    await openRecord();
    expect(screen.getByText(oldTime)).toBeVisible();
    expect(screen.getByText("R$ 34.000,00")).toBeVisible();
    expect(outcome()).toBeEmptyDOMElement();

    fireEvent.click(refreshButton());

    await announced(succeeded);
    expect(screen.getByText("R$ 40.000,00")).toBeVisible();
    expect(screen.getByText(newTime)).toBeVisible();
    expect(refreshes).toEqual(["A"]);
    expect(reads).toEqual(["A"]);
  });

  it.each(["SELLER", "MANAGER", "FINANCE"] as const)(
    "lets %s refresh and keeps the new time when the record is reopened",
    async (role) => {
      serveReads();
      serveRefresh(() => HttpResponse.json(refreshed()));
      await openRecord(role);

      fireEvent.click(refreshButton());
      await announced(succeeded);
      fireEvent.click(screen.getByRole("link", { name: "abrir B" }));
      await screen.findByRole("heading", { name: "Elétrica Moxotó" });
      fireEvent.click(screen.getByRole("link", { name: "abrir A" }));

      expect(await screen.findByText(newTime)).toBeVisible();
    },
  );

  it.each([
    [
      "503 with the stored record",
      () =>
        HttpResponse.json(
          {
            type: `${problems}/customer-refresh-unavailable`,
            record: record(),
          },
          { status: 503 },
        ),
    ],
    ["500", () => HttpResponse.json({}, { status: 500 })],
    ["network error", () => HttpResponse.error()],
  ])("keeps the figures after a %s", async (_name, answer) => {
    const reads = serveReads();
    serveRefresh(answer);
    await openRecord();

    fireEvent.click(refreshButton());

    await announced(failed);
    expect(screen.getByText("R$ 34.000,00")).toBeVisible();
    expect(screen.getByText(oldTime)).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 1, name: "Comercial Surubim" }),
    ).toBeVisible();
    expect(reads).toEqual(["A"]);
  });

  it("fails at once when the browser is offline, instead of waiting", async () => {
    serveReads();
    serveRefresh(() => HttpResponse.error());
    await openRecord();
    act(() => onlineManager.setOnline(false));

    fireEvent.click(refreshButton());

    await announced(failed);
  });

  it("shows the stored record a 503 carries, with its time", async () => {
    serveReads();
    serveRefresh(() =>
      HttpResponse.json(
        {
          type: `${problems}/customer-refresh-unavailable`,
          record: record({
            availableCents: 3_700_000,
            dataAsOf: "2026-12-07T13:05:00.000Z",
          }),
        },
        { status: 503 },
      ),
    );
    await openRecord();

    fireEvent.click(refreshButton());

    await announced(
      "Não foi possível atualizar agora. Mostrando dados de 07/12 às 10h05",
    );
    expect(screen.getByText("R$ 37.000,00")).toBeVisible();
    expect(screen.getByText(newTime)).toBeVisible();
  });

  it.each([
    [1, "Aguarde 1 minuto para atualizar de novo"],
    [60, "Aguarde 1 minuto para atualizar de novo"],
    [61, "Aguarde 2 minutos para atualizar de novo"],
    [120, "Aguarde 2 minutos para atualizar de novo"],
    [0, failed],
    [121, failed],
    [1.5, failed],
  ])("answers a too-soon retryAfter of %s", async (retryAfter, message) => {
    serveReads();
    serveRefresh(() =>
      HttpResponse.json(
        { type: `${problems}/customer-refresh-too-soon`, retryAfter },
        { status: 429 },
      ),
    );
    await openRecord();

    fireEvent.click(refreshButton());

    await announced(message);
    expect(screen.getByText(oldTime)).toBeVisible();
  });

  it("treats a 429 of another kind as a failure", async () => {
    serveReads();
    serveRefresh(() =>
      HttpResponse.json(
        { type: `${problems}/rate-limited`, retryAfter: 60 },
        { status: 429 },
      ),
    );
    await openRecord();

    fireEvent.click(refreshButton());

    await announced(failed);
  });

  it("marks the search and recent lists stale after a successful refresh", async () => {
    serveReads();
    let calls = 0;
    serveRefresh(() =>
      ++calls === 1
        ? HttpResponse.json(
            { type: `${problems}/customer-refresh-too-soon`, retryAfter: 60 },
            { status: 429 },
          )
        : HttpResponse.json(refreshed()),
    );
    const queryClient = await openRecord();
    const source = createApiCustomerLookupSource(
      createApiClient({ baseUrl: origin }),
    );
    const lists = [
      customerSearchQueryOptions(source, "pit").queryKey,
      customerRecentQueryOptions(source).queryKey,
    ];
    lists.forEach((queryKey) =>
      queryClient.setQueryData(queryKey, { customers: [] }),
    );
    const invalidated = () =>
      lists.map(
        (queryKey) => queryClient.getQueryState(queryKey)?.isInvalidated,
      );

    fireEvent.click(refreshButton());
    await announced("Aguarde 1 minuto para atualizar de novo");
    expect(invalidated()).toEqual([false, false]);

    fireEvent.click(refreshButton());
    await announced(succeeded);
    expect(invalidated()).toEqual([true, true]);
  });

  it("omits the times when the record has none", async () => {
    serveReads([], record({ dataAsOf: null }));
    serveRefresh(() => HttpResponse.json({}, { status: 500 }));
    await openRecord();
    expect(screen.queryByText(/Dados de/)).not.toBeInTheDocument();

    fireEvent.click(refreshButton());

    await announced("Não foi possível atualizar agora.");
    expect(screen.queryByText(/Dados de/)).not.toBeInTheDocument();
  });

  it("does not let an older read replace the refreshed figures", async () => {
    const late = hold();
    let reads = 0;
    server.use(
      http.get(recordUrl, async () => {
        reads += 1;
        if (reads > 1) await late.released;
        return HttpResponse.json(record());
      }),
    );
    serveRefresh(() => HttpResponse.json(refreshed()));
    const queryClient = await openRecord();
    act(() => void queryClient.invalidateQueries());
    await waitFor(() => expect(reads).toBe(2));

    fireEvent.click(refreshButton());
    await announced(succeeded);
    late.release();
    await settle();

    expect(screen.getByText("R$ 40.000,00")).toBeVisible();
    expect(screen.queryByText("R$ 34.000,00")).not.toBeInTheDocument();
  });

  it("does not show one customer's outcome on another", async () => {
    serveReads();
    serveRefresh(() => HttpResponse.json(refreshed()));
    await openRecord();
    fireEvent.click(refreshButton());
    await announced(succeeded);

    fireEvent.click(screen.getByRole("link", { name: "abrir B" }));

    await screen.findByRole("heading", { name: "Elétrica Moxotó" });
    expect(outcome()).toBeEmptyDOMElement();
    expect(screen.getByText("Dados de 07/12 às 09h00")).toBeVisible();
  });

  it("refreshes another customer while one is pending, and keeps the late answer off its record", async () => {
    const slow = hold();
    serveReads();
    const refreshes: string[] = [];
    server.use(
      http.post(refreshUrl, async ({ params }) => {
        refreshes.push(String(params.code));
        if (params.code === "A") {
          await slow.released;
          return HttpResponse.json(refreshed());
        }
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    await openRecord();
    fireEvent.click(refreshButton());
    await waitFor(() => expect(refreshes).toEqual(["A"]));

    fireEvent.click(screen.getByRole("link", { name: "abrir B" }));
    await screen.findByRole("heading", { name: "Elétrica Moxotó" });
    expect(outcome()).toBeEmptyDOMElement();
    expect(refreshButton()).not.toHaveAttribute("aria-busy");
    fireEvent.click(refreshButton());
    const failedForB =
      "Não foi possível atualizar agora. Mostrando dados de 07/12 às 09h00";
    await announced(failedForB);
    slow.release();
    await settle();

    expect(refreshes).toEqual(["A", "B"]);
    expect(outcome().textContent).toBe(failedForB);
    expect(screen.getByText("R$ 12.000,00")).toBeVisible();

    fireEvent.click(screen.getByRole("link", { name: "abrir A" }));
    expect(await screen.findByText("R$ 40.000,00")).toBeVisible();
  });

  it("sends one request for a double click and says it is working", async () => {
    const slow = hold();
    serveReads();
    const refreshes = serveRefresh(async () => {
      await slow.released;
      return HttpResponse.json(refreshed());
    });
    await openRecord();
    const button = refreshButton();

    act(() => {
      button.click();
      button.click();
    });

    await announced("Atualizando…");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(oldTime)).toBeVisible();
    slow.release();
    await announced(succeeded);
    expect(button).not.toHaveAttribute("aria-busy");
    expect(refreshes).toEqual(["A"]);
  });

  it("reports a failure after 45 seconds without an answer", async () => {
    const never = hold();
    const arrived = hold();
    serveReads();
    serveRefresh(async () => {
      arrived.release();
      await never.released;
      return HttpResponse.json(refreshed());
    });
    await openRecord();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    fireEvent.click(refreshButton());
    await arrived.released;
    await act(() => vi.advanceTimersByTimeAsync(44_000));
    expect(outcome().textContent).toBe("Atualizando…");
    await act(() => vi.advanceTimersByTimeAsync(1_100));

    expect(outcome().textContent).toBe(failed);
    expect(screen.getByText("R$ 34.000,00")).toBeVisible();
    never.release();
  });

  it.each([404, 403])(
    "reads the record again after a %i and follows its answer",
    async (status) => {
      const reads = serveReads([() => HttpResponse.json({}, { status: 403 })]);
      serveRefresh(() => HttpResponse.json({}, { status }));
      await openRecord();

      fireEvent.click(refreshButton());

      expect(
        await screen.findByText("Você não tem acesso a este cliente."),
      ).toBeVisible();
      expect(screen.queryByText("R$ 34.000,00")).not.toBeInTheDocument();
      expect(reads).toEqual(["A", "A"]);
    },
  );

  // The ERP may move the customer to another seller while the refresh runs
  // (API T10): the answer is then the former seller's record.
  const formerRecord = (patch: Record<string, unknown> = {}) => ({
    ...record({ dataAsOf: "2026-12-07T13:05:00.000Z" }),
    access: "FORMER_SELLER",
    seller: "Nilo Serafim",
    creditLimitCents: null,
    openCents: null,
    overdueCents: null,
    availableCents: null,
    overdueReceivables: null,
    newOrder: null,
    ...patch,
  });

  it("shows the former seller's record a refresh answers, without credit or a new refresh", async () => {
    const reads = serveReads();
    serveRefresh(() =>
      HttpResponse.json(
        formerRecord({ refreshedAt: "2026-12-07T13:05:00.000Z" }),
      ),
    );
    await openRecord();

    fireEvent.click(refreshButton());

    expect(
      await screen.findByText(/Este cliente agora é atendido por Nilo Serafim/),
    ).toBeVisible();
    await announced(succeeded);
    expect(screen.getByText(newTime)).toBeVisible();
    expect(screen.queryByText("R$ 34.000,00")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Atualizar" }),
    ).not.toBeInTheDocument();
    expect(reads).toEqual(["A"]);
  });

  it("shows the former seller's record a 503 carries", async () => {
    serveReads();
    serveRefresh(() =>
      HttpResponse.json(
        {
          type: `${problems}/customer-refresh-unavailable`,
          record: formerRecord(),
        },
        { status: 503 },
      ),
    );
    await openRecord();

    fireEvent.click(refreshButton());

    expect(
      await screen.findByText(/Este cliente agora é atendido por Nilo Serafim/),
    ).toBeVisible();
    await announced(
      "Não foi possível atualizar agora. Mostrando dados de 07/12 às 10h05",
    );
  });

  it("offers no refresh on a former seller's record, which the API refuses", async () => {
    const refreshes = serveRefresh(() =>
      HttpResponse.json({}, { status: 404 }),
    );
    serveReads(
      [],
      formerRecord({
        titles: [
          {
            number: 42,
            amountCents: 600_000,
            issuedOn: "2026-11-01",
            dueOn: "2026-11-20",
            paidOn: null,
          },
        ],
      }),
    );
    await openRecord();

    expect(
      await screen.findByText(/Este cliente agora é atendido por Nilo Serafim/),
    ).toBeVisible();
    expect(screen.getByText(newTime)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Atualizar" }),
    ).not.toBeInTheDocument();
    const titles = within(screen.getByRole("region", { name: "Títulos" }));
    expect(titles.getByText("01/11/2026")).toBeVisible();
    expect(titles.getByText("20/11/2026")).toBeVisible();
    expect(titles.getByText("Vencido")).toBeVisible();
    expect(refreshes).toEqual([]);
  });

  const formerSeller = () =>
    HttpResponse.json(
      refreshed({
        creditLimitCents: null,
        openCents: null,
        overdueCents: null,
        availableCents: null,
        overdueReceivables: null,
        newOrder: null,
      }),
    );
  const invalidStored = () =>
    HttpResponse.json(
      {
        type: `${problems}/customer-refresh-unavailable`,
        record: record({ availableCents: 9_900_000, newOrder: null }),
      },
      { status: 503 },
    );

  it.each([
    ["a success without credit figures", formerSeller],
    ["a 503 with an invalid record", invalidStored],
  ])(
    "reads once after %s and keeps the message beside the figures",
    async (_name, answer) => {
      const reads = serveReads([
        () => HttpResponse.json(record({ availableCents: 3_000_000 })),
      ]);
      serveRefresh(answer);
      await openRecord();

      fireEvent.click(refreshButton());

      expect(await screen.findByText("R$ 30.000,00")).toBeVisible();
      await announced(failed);
      expect(screen.queryByText("R$ 99.000,00")).not.toBeInTheDocument();
      expect(reads).toEqual(["A", "A"]);
    },
  );

  it.each([
    ["a success without credit figures", formerSeller],
    ["a 503 with an invalid record", invalidStored],
  ])("follows a refusing read after %s", async (_name, answer) => {
    const reads = serveReads([() => HttpResponse.json({}, { status: 403 })]);
    serveRefresh(answer);
    await openRecord();

    fireEvent.click(refreshButton());

    expect(
      await screen.findByText("Você não tem acesso a este cliente."),
    ).toBeVisible();
    expect(reads).toEqual(["A", "A"]);
  });
});
