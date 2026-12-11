import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { AtRiskCustomersPage } from "./at-risk-customers-page";

const mode = vi.hoisted(() => ({ source: "api" as "api" | "example" }));
vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...original.env,
      get VITE_CHURN_RISK_SOURCE() {
        return mode.source;
      },
    },
  };
});

const origin = "http://localhost:3001";
const listUrl = `${origin}/api/v1/churn-risk`;
// Older builds kept unchecked contacts here, only in the browser (W4).
const legacyOverridesKey = "distrilux:risk-contact-overrides";

/**
 * A server with one C14 contact that the routes mark and unmark, so a reload
 * reads what was saved.
 */
function serveContact(contactedAt: string | null) {
  const state = { contactedAt, deletes: 0, posts: 0 };
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({
        ...list,
        customers: [
          customer("C14", "Marina", "high", {
            contactedAt: state.contactedAt,
          }),
          customer("C02", "Nilo", "high", { revenue12mCents: 2000000 }),
        ],
      }),
    ),
    http.delete(`${listUrl}/C14/contact`, () => {
      state.deletes += 1;
      state.contactedAt = null;
      return HttpResponse.json({ customerCode: "C14", contactedAt: null });
    }),
    http.post(`${listUrl}/C14/contact`, () => {
      state.posts += 1;
      state.contactedAt = "2026-12-08T12:00:00.000Z";
      return HttpResponse.json(
        { customerCode: "C14", contactedAt: state.contactedAt },
        { status: 201 },
      );
    }),
  );
  return state;
}
const customer = (
  code: string,
  seller: string,
  band: "high" | "medium",
  overrides: Partial<{
    companyName: string;
    segment: string;
    mainReason: string;
    lastPurchaseOn: string | null;
    revenue12mCents: number;
    contactedAt: string | null;
  }> = {},
) => ({
  customerCode: code,
  companyName: code === "C14" ? "Obras Pitanga Ltda" : `Cliente ${code}`,
  seller,
  segment: "Revenda",
  band,
  mainReason: "Sem comprar há 61 dias",
  lastPurchaseOn: "2026-10-07",
  revenue12mCents: 1234567,
  contactedAt: null,
  ...overrides,
});
const list = {
  asOf: "2026-12-08",
  source: "days_rule",
  scoredOn: "2026-12-08",
  counts: { high: 2, medium: 1 },
  customers: [
    customer("C14", "Marina Teixeira", "high"),
    customer("C02", "Nilo Serafim", "high", { revenue12mCents: 2000000 }),
    customer("C03", "Marina Teixeira", "medium", { revenue12mCents: 500000 }),
  ],
};

afterEach(() => {
  onlineManager.setOnline(true);
  window.localStorage.removeItem(legacyOverridesKey);
  mode.source = "api";
});

function renderPage(
  role: "MANAGER" | "SELLER",
  userId = "user-1",
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
) {
  const view = render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <PortalClientsContext.Provider
          value={{
            publicClient: createApiClient({ baseUrl: origin }),
            protectedClient: createApiClient({
              baseUrl: origin,
              getAuthHeaders: () => ({ Authorization: `Bearer ${userId}` }),
            }),
          }}
        >
          <AtRiskCustomersPage role={role} userId={userId} />
        </PortalClientsContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return { queryClient, ...view };
}

it("shows the manager B2 view, revenue at stake, filters, Ver ficha links, and lets the manager record contact", async () => {
  const requests: string[] = [];
  server.use(
    http.get(listUrl, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json(list);
    }),
    http.post(`${origin}/api/v1/churn-risk/C14/contact`, () =>
      HttpResponse.json(
        { customerCode: "C14", contactedAt: "2026-12-08T15:00:00.000Z" },
        { status: 201 },
      ),
    ),
  );
  renderPage("MANAGER");
  expect(await screen.findByText("Obras Pitanga Ltda")).toBeInTheDocument();
  expect(
    screen.getByText(/Ritmo de compra · calculado em 08\/12/i),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Clientes ativos que saíram do próprio ritmo de compra/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("region", { name: "Faturamento em jogo" }),
  ).toHaveTextContent(/R\$\s*0,00\s*de\s*R\$\s*37\.345,67/);
  expect(
    screen.getByRole("columnheader", { name: "Vendedor" }),
  ).toBeInTheDocument();

  const row = screen.getByText("Obras Pitanga Ltda").closest("tr")!;
  expect(row).toHaveTextContent(/R\$\s*12\.345,67/);
  expect(row).toHaveAttribute("data-attention", "true");
  const recordLink = within(row).getByRole("link", {
    name: /Ver ficha de Obras Pitanga Ltda/,
  });
  expect(recordLink).toHaveAttribute("href", "/clientes/C14/historico");

  expect(
    screen.getByText("Nota provisória: dias sem comprar"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/dados de exemplo/i)).not.toBeInTheDocument();

  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Vendedor" }),
    "Marina Teixeira",
  );
  await userEvent.click(screen.getByRole("button", { name: "Risco alto" }));
  expect(screen.getByText("Obras Pitanga Ltda")).toBeInTheDocument();
  expect(screen.queryByText("Cliente C02")).not.toBeInTheDocument();
  expect(screen.queryByText("Cliente C03")).not.toBeInTheDocument();
  expect(screen.getByText(/1 alto · 1 médio/)).toBeInTheDocument();
  expect(screen.getByText(/2 clientes · 0 com contato/)).toBeInTheDocument();

  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Vendedor já falou" }),
  );
  expect(await within(row).findByText(/Contato em 08\/12/)).toBeInTheDocument();
  expect(within(row).queryByText(/Por /)).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Contato registrado: Obras Pitanga Ltda.",
  );
  expect(
    screen.getByRole("region", { name: "Faturamento em jogo" }),
  ).toHaveTextContent(/R\$\s*12\.345,67\s*de\s*R\$\s*12\.345,67/);
  expect(screen.getByText(/2 clientes · 1 com contato/)).toBeInTheDocument();
  expect(requests).toEqual([listUrl]);
});

it("renders every customer authorized by the server for a seller without seller column or seller filter", async () => {
  const requests: string[] = [];
  server.use(
    http.get(listUrl, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json(list);
    }),
  );
  renderPage("SELLER", "marina-1");
  expect(await screen.findByText("Obras Pitanga Ltda")).toBeInTheDocument();
  expect(screen.getByText("Cliente C02")).toBeInTheDocument();
  expect(screen.getByText("Cliente C03")).toBeInTheDocument();
  expect(
    screen.queryByRole("columnheader", { name: "Vendedor" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("combobox", { name: "Vendedor" }),
  ).not.toBeInTheDocument();
  expect(screen.getAllByRole("checkbox", { name: "Já falei" })).toHaveLength(3);
  await userEvent.click(screen.getByRole("button", { name: "Risco médio" }));
  expect(screen.getByText("Cliente C03")).toBeInTheDocument();
  expect(screen.queryByText("Obras Pitanga Ltda")).not.toBeInTheDocument();
  expect(requests).toEqual([listUrl]);
});

it("accepts negative revenue12mCents and empty seller without duplicating the blank option or breaking the bar", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({
        ...list,
        counts: { high: 1, medium: 1 },
        customers: [
          customer("C14", "", "high", { revenue12mCents: -15000 }),
          customer("C03", "Marina Teixeira", "medium", {
            revenue12mCents: 500000,
          }),
        ],
      }),
    ),
  );
  renderPage("MANAGER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  expect(row).toHaveTextContent(/−R\$\s*150,00/);
  expect(row).toHaveTextContent("Sem vendedor");
  const sellerSelect = screen.getByRole("combobox", { name: "Vendedor" });
  const options = within(sellerSelect).getAllByRole("option");
  expect(options.map((option) => option.getAttribute("value"))).toEqual([
    "",
    "Marina Teixeira",
  ]);
  expect(
    screen.getByRole("region", { name: "Faturamento em jogo" }),
  ).toHaveTextContent(/R\$\s*0,00\s*de\s*R\$\s*5\.000,00/);
});

it("blocks synchronous duplicate contact clicks, disables sibling buttons while pending, and cancels in-flight refetches", async () => {
  let listCalls = 0;
  let resolveSlowRefetch: ((response: Response) => void) | undefined;
  server.use(
    http.get(listUrl, () => {
      listCalls += 1;
      if (listCalls === 1) {
        return HttpResponse.json(list);
      }
      return new Promise<Response>((resolve) => {
        resolveSlowRefetch = resolve;
      });
    }),
  );

  let finishPost: ((response: Response) => void) | undefined;
  let posts = 0;
  const headers: string[] = [];
  server.use(
    http.post(`${origin}/api/v1/churn-risk/C14/contact`, ({ request }) => {
      posts += 1;
      headers.push(request.headers.get("Authorization") ?? "");
      return new Promise<Response>((resolve) => {
        finishPost = resolve;
      });
    }),
  );

  const { queryClient } = renderPage("SELLER");
  const firstRow = (await screen.findByText("Obras Pitanga Ltda")).closest(
    "tr",
  )!;
  const secondRow = screen.getByText("Cliente C02").closest("tr")!;
  const firstButton = within(firstRow).getByRole("checkbox", {
    name: "Já falei",
  });
  const secondButton = within(secondRow).getByRole("checkbox", {
    name: "Já falei",
  });

  // Start a background list refetch before posting contact.
  void queryClient.invalidateQueries({
    queryKey: ["churn-risk", "api", "SELLER", "user-1"],
  });

  // Two synchronous clicks in the same tick must fire exactly one POST.
  fireEvent.click(firstButton);
  fireEvent.click(firstButton);
  await waitFor(() => expect(posts).toBe(1));
  expect(headers).toEqual(["Bearer user-1"]);

  // Other contact buttons must be visually disabled while the request is in flight.
  await waitFor(() =>
    expect(secondButton).toHaveAttribute("aria-disabled", "true"),
  );
  fireEvent.click(secondButton);
  expect(posts).toBe(1);

  finishPost?.(
    HttpResponse.json(
      { customerCode: "C14", contactedAt: "2026-12-07T15:00:00.000Z" },
      { status: 201 },
    ),
  );
  expect(
    await within(firstRow).findByText(/Contato em 07\/12/),
  ).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Contato registrado: Obras Pitanga Ltda.",
  );

  // Even if the stale refetch finishes afterwards, the cancelled query must not overwrite contactedAt.
  resolveSlowRefetch?.(HttpResponse.json(list));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(within(firstRow).getByText(/Contato em 07\/12/)).toBeInTheDocument();
});

it("shows an error and retry when the list fails contract validation", async () => {
  let valid = false;
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json(
        valid
          ? list
          : { ...list, customers: [{ ...list.customers[0], band: "urgent" }] },
      ),
    ),
  );
  renderPage("MANAGER");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Não foi possível carregar os clientes em risco",
  );
  expect(screen.queryByText("Obras Pitanga Ltda")).not.toBeInTheDocument();
  valid = true;
  await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
  expect(await screen.findByText("Obras Pitanga Ltda")).toBeInTheDocument();
});

it("labels examples, preserves example contact marks across remounts in the same QueryClient, and clears them on cache clear", async () => {
  mode.source = "example";
  const sharedClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const first = renderPage("SELLER", "seller-ex", sharedClient);
  expect(await screen.findByText(/dados de exemplo/i)).toBeInTheDocument();
  expect(screen.queryByText("Baixo")).not.toBeInTheDocument();

  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  );
  expect(await within(row).findByText(/Contato em/)).toBeInTheDocument();

  first.unmount();

  const second = renderPage("SELLER", "seller-ex", sharedClient);
  const remountedRow = (await screen.findByText("Obras Pitanga Ltda")).closest(
    "tr",
  )!;
  expect(within(remountedRow).getByText(/Contato em/)).toBeInTheDocument();
  second.unmount();

  sharedClient.clear();
  renderPage("SELLER", "seller-ex", sharedClient);
  const resetRow = (await screen.findByText("Obras Pitanga Ltda")).closest(
    "tr",
  )!;
  expect(
    within(resetRow).getByRole("checkbox", { name: "Já falei" }),
  ).toBeInTheDocument();
});

it("rejects a low band in the API response instead of rendering it", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({
        ...list,
        customers: [list.customers[0], { ...list.customers[1], band: "low" }],
      }),
    ),
  );
  renderPage("MANAGER");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Não foi possível carregar os clientes em risco",
  );
  expect(screen.queryByText("Cliente C02")).not.toBeInTheDocument();
  expect(screen.queryByText("Obras Pitanga Ltda")).not.toBeInTheDocument();
});

it("shows a model calculation date without a provisional note", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({ ...list, source: "model", scoredOn: "2026-12-07" }),
    ),
  );
  renderPage("MANAGER");
  expect(await screen.findByText("Obras Pitanga Ltda")).toBeInTheDocument();
  expect(
    screen.getByText(/Ritmo de compra · calculado em 07\/12/i),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Nota provisória: dias sem comprar"),
  ).not.toBeInTheDocument();
});

it("shows distinct empty messages for an empty portfolio versus an active filter with no matches", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({
        ...list,
        counts: { high: 0, medium: 0 },
        customers: [],
      }),
    ),
  );
  const emptyView = renderPage("SELLER");
  expect(
    await screen.findByText("Nenhum cliente em risco no momento."),
  ).toBeInTheDocument();
  expect(screen.queryByText(/filtros selecionados/i)).not.toBeInTheDocument();
  emptyView.unmount();

  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({
        ...list,
        counts: { high: 1, medium: 0 },
        customers: [list.customers[0]],
      }),
    ),
  );
  renderPage("SELLER");
  await screen.findByText("Obras Pitanga Ltda");
  await userEvent.click(screen.getByRole("button", { name: "Risco médio" }));
  expect(
    screen.getByText("Nenhum cliente em risco para os filtros selecionados."),
  ).toBeInTheDocument();
});

it("does not claim contact was saved when the response is malformed", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({ ...list, customers: [list.customers[0]] }),
    ),
  );
  server.use(
    http.post(`${origin}/api/v1/churn-risk/C14/contact`, () =>
      HttpResponse.json(
        { customerCode: "C14", contactedAt: "yesterday" },
        { status: 201 },
      ),
    ),
  );
  renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  );
  expect(await within(row).findByRole("alert")).toHaveTextContent(
    /Não foi possível marcar o contato/,
  );
  expect(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  ).toBeInTheDocument();
  expect(within(row).queryByText(/Contato em/)).not.toBeInTheDocument();
});

it("rejects a contact response naming another customer", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({ ...list, customers: [list.customers[0]] }),
    ),
  );
  server.use(
    http.post(`${origin}/api/v1/churn-risk/C14/contact`, () =>
      HttpResponse.json(
        { customerCode: "C02", contactedAt: "2026-12-07T15:00:00.000Z" },
        { status: 201 },
      ),
    ),
  );
  renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  );
  expect(await within(row).findByRole("alert")).toHaveTextContent(
    /Não foi possível marcar o contato/,
  );
  expect(within(row).queryByText(/Contato em/)).not.toBeInTheDocument();
});

it("keeps contact available after a failed POST and records a successful retry", async () => {
  server.use(http.get(listUrl, () => HttpResponse.json(list)));
  let posts = 0;
  server.use(
    http.post(`${origin}/api/v1/churn-risk/C14/contact`, () => {
      posts += 1;
      return posts === 1
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json(
            { customerCode: "C14", contactedAt: "2026-12-07T15:00:00.000Z" },
            { status: 201 },
          );
    }),
  );
  renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  );
  expect(await within(row).findByRole("alert")).toHaveTextContent(
    /Não foi possível marcar o contato/,
  );
  expect(within(row).queryByText(/Contato em/)).not.toBeInTheDocument();
  const retry = within(row).getByRole("checkbox", { name: "Já falei" });
  expect(retry).toBeEnabled();
  await userEvent.click(retry);
  expect(await within(row).findByText(/Contato em 07\/12/)).toBeInTheDocument();
  expect(posts).toBe(2);
});

it("forgets a seller filter when refreshed data no longer contains that seller", async () => {
  server.use(http.get(listUrl, () => HttpResponse.json(list)));
  const { queryClient } = renderPage("MANAGER");
  await screen.findByText("Obras Pitanga Ltda");
  const sellerFilter = screen.getByRole("combobox", { name: "Vendedor" });
  await userEvent.selectOptions(sellerFilter, "Marina Teixeira");
  queryClient.setQueryData(["churn-risk", "api", "MANAGER", "user-1"], {
    ...list,
    counts: { high: 1, medium: 0 },
    customers: [list.customers[1]],
  });
  expect(await screen.findByText("Cliente C02")).toBeInTheDocument();
  expect(sellerFilter).toHaveValue("");
  expect(screen.getByText(/1 alto · 0 médio/)).toBeInTheDocument();
});

it("hides a previously loaded list after an HTTP failure and recovers on retry", async () => {
  let broken = false;
  server.use(
    http.get(listUrl, () =>
      broken
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json(list),
    ),
  );
  const { queryClient } = renderPage("MANAGER");
  await screen.findByText("Obras Pitanga Ltda");
  broken = true;
  await queryClient.invalidateQueries({
    queryKey: ["churn-risk", "api", "MANAGER", "user-1"],
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Não foi possível carregar os clientes em risco",
  );
  expect(screen.queryByText("Obras Pitanga Ltda")).not.toBeInTheDocument();
  expect(screen.queryByText(/dados de exemplo/i)).not.toBeInTheDocument();
  broken = false;
  await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
  expect(await screen.findByText("Obras Pitanga Ltda")).toBeInTheDocument();
});

it("shows a listed contact time sent with sub-millisecond precision", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({
        ...list,
        customers: [
          {
            ...list.customers[0],
            contactedAt: "2026-12-07T15:00:00.123456Z",
          },
        ],
      }),
    ),
  );
  renderPage("MANAGER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  expect(within(row).getByText(/Contato em 07\/12/)).toBeInTheDocument();
});

it("records a contact confirmed with sub-millisecond precision", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({ ...list, customers: [list.customers[0]] }),
    ),
  );
  server.use(
    http.post(`${origin}/api/v1/churn-risk/C14/contact`, () =>
      HttpResponse.json(
        { customerCode: "C14", contactedAt: "2026-12-07T15:00:00.123456Z" },
        { status: 201 },
      ),
    ),
  );
  renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  );
  expect(await within(row).findByText(/Contato em 07\/12/)).toBeInTheDocument();
});

it("shows the offline contact error and only retries after an explicit online click", async () => {
  let posts = 0;
  server.use(
    http.get(listUrl, () => HttpResponse.json(list)),
    http.post(`${origin}/api/v1/churn-risk/C14/contact`, () => {
      posts += 1;
      return posts === 1
        ? HttpResponse.error()
        : HttpResponse.json(
            { customerCode: "C14", contactedAt: "2026-12-11T15:00:00.000Z" },
            { status: 201 },
          );
    }),
  );
  renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  onlineManager.setOnline(false);
  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  );
  expect(
    await within(row).findByText(
      "Não foi possível marcar o contato. Tente de novo.",
    ),
  ).toBeVisible();
  expect(posts).toBe(1);
  const contactButtons = screen.getAllByRole("checkbox", {
    name: "Já falei",
  });
  expect(contactButtons.length).toBeGreaterThan(1);
  for (const button of contactButtons) expect(button).toBeEnabled();
  onlineManager.setOnline(true);
  // Proves nothing is sent again after the connection returns.
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(posts).toBe(1);
  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  );
  expect(await within(row).findByText(/Contato em 11\/12/)).toBeVisible();
  expect(posts).toBe(2);
});

it("W4 unchecks a registered contact on the server and reads it back after a reload", async () => {
  window.localStorage.setItem(
    legacyOverridesKey,
    JSON.stringify({ C14: { contacted: false } }),
  );
  const state = serveContact("2026-12-07T15:00:00.000Z");
  const first = renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  // The old browser-only override is gone and no longer hides the mark.
  expect(window.localStorage.getItem(legacyOverridesKey)).toBeNull();
  const box = within(row).getByRole("checkbox", { name: "Já falei" });
  expect(box).toHaveAttribute("aria-checked", "true");

  await userEvent.click(box);

  await waitFor(() =>
    expect(
      within(row).getByRole("checkbox", { name: "Já falei" }),
    ).toHaveAttribute("aria-checked", "false"),
  );
  expect(state.deletes).toBe(1);
  expect(state.posts).toBe(0);
  expect(screen.queryByText(/Desmarcar vale só nesta tela/)).toBeNull();
  first.unmount();

  renderPage("SELLER");
  const again = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  expect(
    within(again).getByRole("checkbox", { name: "Já falei" }),
  ).toHaveAttribute("aria-checked", "false");
});

it("W4 keeps the contact checked and says so when the unmark fails", async () => {
  serveContact("2026-12-07T15:00:00.000Z");
  let deletes = 0;
  server.use(
    http.delete(`${listUrl}/C14/contact`, () => {
      deletes += 1;
      return new HttpResponse(null, { status: 503 });
    }),
  );
  renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;

  await userEvent.click(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  );

  expect(await within(row).findByRole("alert")).toHaveTextContent(
    /Não foi possível desmarcar o contato/,
  );
  expect(
    within(row).getByRole("checkbox", { name: "Já falei" }),
  ).toHaveAttribute("aria-checked", "true");
  expect(within(row).getByText(/Contato em 07\/12/)).toBeInTheDocument();
  expect(deletes).toBe(1);
});

it("W4 does not replay an unmark click after reconnecting", async () => {
  const state = serveContact("2026-12-07T15:00:00.000Z");
  renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  onlineManager.setOnline(false);
  try {
    await userEvent.click(
      within(row).getByRole("checkbox", { name: "Já falei" }),
    );
    await waitFor(() => expect(state.deletes).toBe(1));
  } finally {
    onlineManager.setOnline(true);
  }
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(state.deletes).toBe(1);
});

it("keeps the strip block and the headline in sync with the contact checkbox", async () => {
  const state = serveContact("2026-12-07T15:00:00.000Z");
  renderPage("SELLER");
  const row = (await screen.findByText("Obras Pitanga Ltda")).closest("tr")!;
  const card = screen.getByRole("region", { name: "Faturamento em jogo" });
  const block = () =>
    within(card).getByRole("button", { name: /^Obras Pitanga Ltda,/ });
  expect(block()).toHaveAttribute("data-state", "contacted");
  expect(card).toHaveTextContent(/R\$\s*12\.345,67\s*de/);

  await userEvent.click(within(row).getByRole("checkbox"));
  await waitFor(() => expect(block()).toHaveAttribute("data-state", "high"));
  expect(card).toHaveTextContent(/R\$\s*0,00\s*de/);

  await userEvent.click(within(row).getByRole("checkbox"));
  await waitFor(() =>
    expect(block()).toHaveAttribute("data-state", "contacted"),
  );
  expect(card).toHaveTextContent(/R\$\s*12\.345,67\s*de/);
  expect([state.deletes, state.posts]).toEqual([1, 1]);
});

it("orders both the table rows and the strip blocks by the chosen sort pill", async () => {
  server.use(http.get(listUrl, () => HttpResponse.json(list)));
  renderPage("MANAGER");
  await screen.findByText("Obras Pitanga Ltda");
  const group = screen.getByRole("group", { name: "Ordenar por" });
  expect(within(group).getByRole("button", { name: "Risco" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const rowNames = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map(
        (row) => row.textContent?.match(/Cliente C\d+|Obras Pitanga Ltda/)?.[0],
      );
  const stripNames = () =>
    within(screen.getByRole("region", { name: "Faturamento em jogo" }))
      .getAllByRole("button")
      .map((button) => button.getAttribute("data-tip")?.split(" · ")[0]);

  await userEvent.click(within(group).getByRole("button", { name: "Valor" }));
  expect(rowNames()).toEqual([
    "Cliente C02",
    "Obras Pitanga Ltda",
    "Cliente C03",
  ]);
  expect(stripNames()).toEqual(rowNames());
  expect(within(group).getByRole("button", { name: "Valor" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  for (const name of ["Risco", "Dias sem comprar", "Valor"]) {
    await userEvent.click(within(group).getByRole("button", { name }));
    expect(stripNames()).toEqual(rowNames());
  }
});
