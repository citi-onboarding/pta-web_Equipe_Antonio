import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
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
const customer = (code: string, seller: string, band: "high" | "medium") => ({
  customerCode: code,
  companyName: code === "C14" ? "Comercial Surubim" : `Cliente ${code}`,
  seller,
  segment: "Revenda",
  band,
  mainReason: "Sem comprar há 61 dias",
  lastPurchaseOn: "2026-10-07",
  revenue12mCents: 1234567,
  contactedAt: null,
});
const list = {
  asOf: "2026-12-08",
  source: "days_rule",
  scoredOn: "2026-12-08",
  counts: { high: 2, medium: 1 },
  customers: [
    customer("C14", "Juliana Freitas", "high"),
    customer("C02", "Patrícia Lins", "high"),
    customer("C03", "Juliana Freitas", "medium"),
  ],
};

afterEach(() => {
  mode.source = "api";
});

function renderPage(role: "MANAGER" | "SELLER", userId = "user-1") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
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
    </QueryClientProvider>,
  );
  return queryClient;
}

it("shows the manager's returned list and filters without asking for another portfolio", async () => {
  const requests: string[] = [];
  server.use(
    http.get(listUrl, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json(list);
    }),
  );
  renderPage("MANAGER");
  expect(await screen.findByText("Comercial Surubim")).toBeInTheDocument();
  expect(
    screen.getByRole("columnheader", { name: "Vendedor" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Comercial Surubim").closest("tr")).toHaveTextContent(
    /R\$\s*12\.345,67/,
  );
  expect(
    screen.getByText("Nota provisória: dias sem comprar"),
  ).toBeInTheDocument();
  expect(screen.getByText(/08\/12\/2026/)).toBeInTheDocument();
  expect(screen.queryByText(/dados de exemplo/i)).not.toBeInTheDocument();
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Vendedor" }),
    "Juliana Freitas",
  );
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Faixa" }),
    "high",
  );
  expect(screen.getByText("Comercial Surubim")).toBeInTheDocument();
  expect(screen.queryByText("Cliente C02")).not.toBeInTheDocument();
  expect(screen.queryByText("Cliente C03")).not.toBeInTheDocument();
  expect(screen.getByText(/1 alto/)).toBeInTheDocument();
  expect(screen.getByText(/1 médio/)).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Marcar contato feito" }),
  ).not.toBeInTheDocument();
  expect(requests).toEqual([listUrl]);
});

it("renders every customer authorized by the server without filtering a seller portfolio", async () => {
  const requests: string[] = [];
  server.use(
    http.get(listUrl, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json(list);
    }),
  );
  renderPage("SELLER", "juliana-1");
  expect(await screen.findByText("Comercial Surubim")).toBeInTheDocument();
  expect(screen.getByText("Cliente C02")).toBeInTheDocument();
  expect(screen.getByText("Cliente C03")).toBeInTheDocument();
  expect(
    screen.queryByRole("columnheader", { name: "Vendedor" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("combobox", { name: "Vendedor" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getAllByRole("button", { name: "Marcar contato feito" }),
  ).toHaveLength(3);
  expect(requests).toEqual([listUrl]);
});

it("records seller contact once while pending and shows the confirmed date", async () => {
  server.use(http.get(listUrl, () => HttpResponse.json(list)));
  let finish: ((response: Response) => void) | undefined;
  let posts = 0;
  const headers: string[] = [];
  server.use(
    http.post(`${origin}/api/v1/churn-risk/C14/contact`, ({ request }) => {
      posts += 1;
      headers.push(request.headers.get("Authorization") ?? "");
      return new Promise<Response>((resolve) => {
        finish = resolve;
      });
    }),
  );
  renderPage("SELLER");
  const row = (await screen.findByText("Comercial Surubim")).closest("tr")!;
  const button = within(row).getByRole("button", {
    name: "Marcar contato feito",
  });
  await userEvent.click(button);
  await userEvent.click(button);
  expect(posts).toBe(1);
  expect(headers).toEqual(["Bearer user-1"]);
  finish?.(
    HttpResponse.json(
      { customerCode: "C14", contactedAt: "2026-12-07T15:00:00.000Z" },
      { status: 201 },
    ),
  );
  expect(await within(row).findByText(/Contato em 07\/12/)).toBeInTheDocument();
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
  expect(screen.queryByText("Comercial Surubim")).not.toBeInTheDocument();
  valid = true;
  await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
  expect(await screen.findByText("Comercial Surubim")).toBeInTheDocument();
});

it("labels examples and never exposes a low band", async () => {
  mode.source = "example";
  renderPage("MANAGER");
  expect(await screen.findByText(/dados de exemplo/i)).toBeInTheDocument();
  expect(screen.queryByText("Baixo")).not.toBeInTheDocument();
  expect(await screen.findByText(/9 alto · 14 médio/)).toBeInTheDocument();
  const rows = screen.getAllByRole("row").slice(1);
  expect(rows.slice(0, 9).every((row) => within(row).queryByText("Alto"))).toBe(
    true,
  );
  expect(rows.slice(9).every((row) => within(row).queryByText("Médio"))).toBe(
    true,
  );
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
  expect(screen.queryByText("Comercial Surubim")).not.toBeInTheDocument();
});

it("shows a model calculation date without a provisional note", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({ ...list, source: "model", scoredOn: "2026-12-07" }),
    ),
  );
  renderPage("MANAGER");
  expect(await screen.findByText("Comercial Surubim")).toBeInTheDocument();
  expect(screen.getByText(/07\/12\/2026/)).toBeInTheDocument();
  expect(
    screen.queryByText("Nota provisória: dias sem comprar"),
  ).not.toBeInTheDocument();
});

it("shows an empty list when the authorized response has no customers", async () => {
  server.use(
    http.get(listUrl, () =>
      HttpResponse.json({
        ...list,
        counts: { high: 0, medium: 0 },
        customers: [],
      }),
    ),
  );
  renderPage("SELLER");
  expect(
    await screen.findByText(/Nenhum cliente em risco/),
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
  const row = (await screen.findByText("Comercial Surubim")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("button", { name: "Marcar contato feito" }),
  );
  expect(await within(row).findByRole("alert")).toHaveTextContent(
    /Não foi possível marcar o contato/,
  );
  expect(
    within(row).getByRole("button", { name: "Marcar contato feito" }),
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
  const row = (await screen.findByText("Comercial Surubim")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("button", { name: "Marcar contato feito" }),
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
  const row = (await screen.findByText("Comercial Surubim")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("button", { name: "Marcar contato feito" }),
  );
  expect(await within(row).findByRole("alert")).toHaveTextContent(
    /Não foi possível marcar o contato/,
  );
  expect(within(row).queryByText(/Contato em/)).not.toBeInTheDocument();
  const retry = within(row).getByRole("button", {
    name: "Marcar contato feito",
  });
  expect(retry).toBeEnabled();
  await userEvent.click(retry);
  expect(await within(row).findByText(/Contato em 07\/12/)).toBeInTheDocument();
  expect(posts).toBe(2);
});

it("forgets a seller filter when refreshed data no longer contains that seller", async () => {
  server.use(http.get(listUrl, () => HttpResponse.json(list)));
  const client = renderPage("MANAGER");
  await screen.findByText("Comercial Surubim");
  const sellerFilter = screen.getByRole("combobox", { name: "Vendedor" });
  await userEvent.selectOptions(sellerFilter, "Juliana Freitas");
  client.setQueryData(["churn-risk", "api", "MANAGER", "user-1"], {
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
  const client = renderPage("MANAGER");
  await screen.findByText("Comercial Surubim");
  broken = true;
  await client.invalidateQueries({
    queryKey: ["churn-risk", "api", "MANAGER", "user-1"],
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Não foi possível carregar os clientes em risco",
  );
  expect(screen.queryByText("Comercial Surubim")).not.toBeInTheDocument();
  expect(screen.queryByText(/dados de exemplo/i)).not.toBeInTheDocument();
  broken = false;
  await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
  expect(await screen.findByText("Comercial Surubim")).toBeInTheDocument();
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
  const row = (await screen.findByText("Comercial Surubim")).closest("tr")!;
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
  const row = (await screen.findByText("Comercial Surubim")).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("button", { name: "Marcar contato feito" }),
  );
  expect(await within(row).findByText(/Contato em 07\/12/)).toBeInTheDocument();
});
