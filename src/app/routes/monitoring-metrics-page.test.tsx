import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { MonitoringMetricsPage } from "./monitoring-metrics-page";

const mode = vi.hoisted(() => ({
  source: "api" as "api" | "example",
  dashboard: "example" as "api" | "example",
}));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_MONITORING_METRICS_SOURCE() {
        return mode.source;
      },
      get VITE_SALES_DASHBOARD_SOURCE() {
        return mode.dashboard;
      },
    },
  };
});

const apiOrigin = "http://localhost:3001";
const metricsUrl = `${apiOrigin}/api/v1/monitoring-metrics`;
const notice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

const portalShare = {
  portalOrders: 10,
  erpOrders: 20,
  erpOrdersWithPortalReference: 9,
  shareBasisPoints: 5000,
  erpCoverage: "complete",
  reason: null,
};
const credit = {
  blockedOrders: 4,
  decisions: {
    approvedByFinance: 2,
    rejectedByFinance: 1,
    approvedByManager: 1,
    rejectedByManager: 0,
  },
  decidedOrders: 4,
};
const triageCorrections = {
  orderDrafts: 3,
  orderFieldsExtracted: 12,
  orderFieldsCorrected: 2,
  contractsMeasured: 1,
  contractFieldsProposed: 9,
  contractFieldsCorrected: 1,
  contractsNotMeasured: 0,
};
const churnContacts = {
  contactedCustomers: 5,
  returnedCustomers: 2,
  stillObserving: 1,
};

function month(overrides: Record<string, unknown> = {}) {
  return {
    month: "2026-11",
    coverage: "complete",
    portalShare,
    credit,
    triageCorrections,
    churnContacts,
    ...overrides,
  };
}

function body(overrides: Record<string, unknown> = {}) {
  return {
    generatedAt: "2026-12-09T17:32:00.000Z",
    timezone: "America/Recife",
    from: "2026-11",
    to: "2026-11",
    months: [month()],
    pendingFinanceNow: 3,
    erpCountedThrough: "2026-12-09T16:05:00.000Z",
    lastErpSyncAt: "2026-12-09T16:05:00.000Z",
    measuredSince: {
      orders: "2026-10-01",
      erpOrderCount: "2026-12-01",
      orderImports: null,
      contractCorrections: "2026-11-20",
      churnContacts: "2026-11-10",
    },
    ...overrides,
  };
}

function answerWith(
  response: () => Response | Promise<Response>,
  received: string[] = [],
) {
  server.use(
    http.get(metricsUrl, ({ request }) => {
      received.push(request.url);
      return response();
    }),
  );
  return received;
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, retryDelay: 0, staleTime: 60_000 },
    },
  });
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: () => ({ Authorization: "Bearer manager-token" }),
    }),
  };
  return render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <MemoryRouter>
          <MonitoringMetricsPage role="MANAGER" />
        </MemoryRouter>
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
}

const monthSection = (name: string) => screen.findByRole("region", { name });
const card = (section: HTMLElement, name: string) =>
  within(section).getByRole("region", { name });
/** The figure whose label is `label` inside a card: its label and value share a row. */
function figure(scope: HTMLElement, label: string) {
  const row = within(scope).getByText(label).closest("div");
  if (!row) throw new Error(`No row for ${label}`);
  return row;
}

beforeEach(() => {
  mode.source = "api";
  mode.dashboard = "example";
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-09T14:40:00-03:00"));
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the monitoring metrics page", () => {
  it("shows 50% for 10 of 20 orders, with the period and times in Recife", async () => {
    const received = answerWith(() => HttpResponse.json(body()));
    renderPage();

    const section = await monthSection("nov/2026");
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Métricas de acompanhamento",
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Período: nov/2026 · Consulta às 14:32 de 09/12/2026 · ERP contado até 09/12/2026 13:05 · Última sincronização 09/12/2026 13:05",
      ),
    ).toBeVisible();
    const share = card(section, "Pedidos pelo portal");
    expect(within(share).getByText("50%")).toBeVisible();
    expect(within(share).getByText("10 de 20 pedidos do ERP")).toBeVisible();
    expect(
      screen.getByText("Pedidos aguardando o financeiro agora: 3"),
    ).toBeVisible();
    expect(received).toEqual([metricsUrl]);
  });

  it("dates a last sync from an earlier day", async () => {
    answerWith(() =>
      HttpResponse.json(body({ lastErpSyncAt: "2026-12-08T16:05:00.000Z" })),
    );
    renderPage();

    await monthSection("nov/2026");
    expect(
      screen.getByText(/· Última sincronização 08\/12\/2026 13:05$/),
    ).toBeVisible();
  });

  it("omits the update times the server did not give", async () => {
    answerWith(() =>
      HttpResponse.json(body({ erpCountedThrough: null, lastErpSyncAt: null })),
    );
    renderPage();

    await monthSection("nov/2026");
    expect(
      screen.getByText("Período: nov/2026 · Consulta às 14:32 de 09/12/2026"),
    ).toBeVisible();
  });

  it("shows the portal order count and the reason when the share is unavailable", async () => {
    answerWith(() =>
      HttpResponse.json(
        body({
          months: [
            month({
              portalShare: {
                ...portalShare,
                erpOrders: null,
                erpOrdersWithPortalReference: null,
                shareBasisPoints: null,
                erpCoverage: "unavailable",
                reason: "erp_count_not_started",
              },
            }),
          ],
        }),
      ),
    );
    renderPage();

    const share = card(await monthSection("nov/2026"), "Pedidos pelo portal");
    expect(within(share).getByText("Indisponível")).toBeVisible();
    expect(
      within(share).getByText(
        "O total de pedidos do ERP começou a ser contado em 01/12/2026.",
      ),
    ).toBeVisible();
    expect(within(share).getByText("10 pedidos do portal")).toBeVisible();
    expect(within(share).queryByText(/%/)).toBeNull();
  });

  it("says how many confirmed contracts are left out of the contract figures", async () => {
    answerWith(() =>
      HttpResponse.json(
        body({
          months: [
            month({
              triageCorrections: {
                ...triageCorrections,
                contractsNotMeasured: 2,
              },
            }),
          ],
        }),
      ),
    );
    renderPage();

    const triage = card(await monthSection("nov/2026"), "Correções na triagem");
    expect(
      within(triage).getByText(
        "2 contratos confirmados antes da medição não entram nos números de contrato.",
      ),
    ).toBeVisible();
  });

  it("says nothing about left-out contracts when none were", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();

    const triage = card(await monthSection("nov/2026"), "Correções na triagem");
    expect(within(triage).queryByText(/antes da medição/)).toBeNull();
  });

  it("shows a null block as not measured, with since when, and a zero as 0", async () => {
    answerWith(() =>
      HttpResponse.json(
        body({
          months: [
            month({
              triageCorrections: null,
              credit: {
                ...credit,
                blockedOrders: 0,
                decidedOrders: 0,
                decisions: {
                  approvedByFinance: 0,
                  rejectedByFinance: 0,
                  approvedByManager: 0,
                  rejectedByManager: 0,
                },
              },
              churnContacts: null,
            }),
          ],
          measuredSince: {
            orders: "2026-10-01",
            erpOrderCount: null,
            orderImports: null,
            contractCorrections: "2026-11-20",
            churnContacts: null,
          },
        }),
      ),
    );
    renderPage();

    const section = await monthSection("nov/2026");
    const triage = card(section, "Correções na triagem");
    expect(within(triage).getByText("Sem medição neste mês")).toBeVisible();
    expect(within(triage).getByText("Medido desde 20/11/2026")).toBeVisible();
    const contacts = card(section, "Contatos de clientes em risco");
    expect(within(contacts).getByText("Sem medição neste mês")).toBeVisible();
    expect(within(contacts).getByText("Ainda sem medição")).toBeVisible();
    const credits = card(section, "Crédito");
    expect(
      figure(credits, "Barrados pelo limite de crédito"),
    ).toHaveTextContent(/^Barrados pelo limite de crédito0$/);
    expect(
      within(credits).getByText(
        /Não conta pedidos recusados por título vencido/,
      ),
    ).toBeVisible();
    expect(within(credits).queryByText("Sem medição neste mês")).toBeNull();
  });

  it("shows the contacts as an association, never as a cause", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();

    const contacts = card(
      await monthSection("nov/2026"),
      "Contatos de clientes em risco",
    );
    expect(figure(contacts, "Clientes contatados")).toHaveTextContent(
      /^Clientes contatados5$/,
    );
    expect(figure(contacts, "Compraram depois do contato")).toHaveTextContent(
      /^Compraram depois do contato2$/,
    );
    expect(figure(contacts, "Ainda em observação")).toHaveTextContent(
      /^Ainda em observação1$/,
    );
    expect(within(contacts).getByText(/ainda em observação/i)).toBeVisible();
    expect(
      within(contacts).getByText(
        "Clientes que compraram depois do contato (até 90 dias). Isso não mostra que o contato causou a compra.",
      ),
    ).toBeVisible();
    expect(screen.getAllByText(/causou/)).toHaveLength(1);
  });

  it("lists the months newest first and marks the current one as in progress", async () => {
    answerWith(() =>
      HttpResponse.json(
        body({
          from: "2026-11",
          to: "2026-12",
          months: [month(), month({ month: "2026-12", coverage: "partial" })],
        }),
      ),
    );
    renderPage();

    const current = await monthSection("dez/2026");
    expect(within(current).getByText("Mês em andamento")).toBeVisible();
    const headings = screen
      .getAllByRole("heading", { level: 2, name: /^(nov|dez)\/2026$/ })
      .map((heading) => heading.textContent);
    expect(headings).toEqual(["dez/2026", "nov/2026"]);
    expect(
      within(await monthSection("nov/2026")).queryByText("Mês em andamento"),
    ).toBeNull();
  });
});

describe("the coverage of every source", () => {
  it("shows a null share as not measured, never as no orders", async () => {
    answerWith(() =>
      HttpResponse.json(body({ months: [month({ portalShare: null })] })),
    );
    renderPage();

    const share = card(await monthSection("nov/2026"), "Pedidos pelo portal");
    expect(within(share).getByText("Sem medição neste mês")).toBeVisible();
    expect(within(share).getByText("Medido desde 01/10/2026")).toBeVisible();
    expect(screen.queryByText("Sem pedidos neste mês.")).toBeNull();
  });

  it("tells since when each source is measured, even when no block is null", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();

    await monthSection("nov/2026");
    expect(
      screen.getByText(
        "Fontes medidas desde: pedidos 01/10/2026 · total do ERP 01/12/2026 · importações de PDF ainda sem medição · correções de contrato 20/11/2026 · contatos 10/11/2026",
      ),
    ).toBeVisible();
  });
});

describe("the period filter", () => {
  it("sends no query first, then asks once for the chosen months", async () => {
    const received = answerWith(() => HttpResponse.json(body()));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderPage();
    await monthSection("nov/2026");

    await user.selectOptions(screen.getByLabelText("De"), "2026-10");
    await user.selectOptions(screen.getByLabelText("Até"), "2026-12");
    expect(received).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Aplicar" }));

    await waitFor(() => expect(received).toHaveLength(2));
    expect(received).toEqual([
      metricsUrl,
      `${metricsUrl}?from=2026-10&to=2026-12`,
    ]);
  });

  it("keeps the applied period visible after a successful response without data", async () => {
    server.use(
      http.get(metricsUrl, ({ request }) => {
        const period = new URL(request.url).searchParams;
        if (
          period.get("from") !== "2026-10" ||
          period.get("to") !== "2026-10"
        ) {
          return HttpResponse.json(body());
        }
        return HttpResponse.json(
          body({
            from: "2026-10",
            to: "2026-10",
            months: [
              month({
                month: "2026-10",
                portalShare: null,
                credit: null,
                triageCorrections: null,
                churnContacts: null,
              }),
            ],
          }),
        );
      }),
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderPage();
    await monthSection("nov/2026");

    await user.selectOptions(screen.getByLabelText("De"), "2026-10");
    await user.selectOptions(screen.getByLabelText("Até"), "2026-10");
    await user.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(await screen.findByText("Nenhum dado neste período.")).toBeVisible();
    expect(screen.getByLabelText("De")).toHaveValue("2026-10");
    expect(screen.getByLabelText("Até")).toHaveValue("2026-10");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Carregando…")).toBeNull();
  });

  it("starts at the period the server answered", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();
    await monthSection("nov/2026");

    expect(screen.getByLabelText("De")).toHaveValue("2026-11");
    expect(screen.getByLabelText("Até")).toHaveValue("2026-11");
  });

  it("does not offer an end before the start or a span over 12 months", async () => {
    answerWith(() => HttpResponse.json(body()));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderPage();
    await monthSection("nov/2026");
    const from = screen.getByLabelText("De");
    const to = screen.getByLabelText("Até");

    await user.selectOptions(from, "2026-10");
    expect(within(to).getByRole("option", { name: "set/2026" })).toBeDisabled();
    expect(within(to).getByRole("option", { name: "out/2026" })).toBeEnabled();

    await user.selectOptions(from, "2025-01");
    expect(within(to).getByRole("option", { name: "dez/2025" })).toBeEnabled();
    expect(within(to).getByRole("option", { name: "jan/2026" })).toBeDisabled();
    expect(
      within(from).getByRole("option", { name: "jan/2025" }),
    ).toBeVisible();
    expect(
      within(from).getByRole("option", { name: "dez/2026" }),
    ).toBeVisible();
    expect(within(from).queryByRole("option", { name: "dez/2024" })).toBeNull();
    expect(within(from).queryByRole("option", { name: "jan/2027" })).toBeNull();
  });

  it("shows that the period is invalid when the server answers 400", async () => {
    let calls = 0;
    answerWith(() =>
      ++calls === 1
        ? HttpResponse.json(body())
        : HttpResponse.json({ title: "Bad Request" }, { status: 400 }),
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderPage();
    await monthSection("nov/2026");

    await user.selectOptions(screen.getByLabelText("De"), "2026-10");
    await user.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(await screen.findByText("Período inválido.")).toBeVisible();
  });
});

describe("the states of the page", () => {
  it("shows loading while the answer is pending", async () => {
    answerWith(() => new Promise<Response>(() => undefined));
    renderPage();

    expect(await screen.findByRole("status")).toHaveTextContent("Carregando…");
  });

  it("shows the error with one retry that asks again", async () => {
    let calls = 0;
    const received = answerWith(() =>
      ++calls === 1
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json(body()),
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as métricas.",
    );
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    await monthSection("nov/2026");
    expect(received).toHaveLength(2);
  });

  it("shows no data when every block of every month is null", async () => {
    answerWith(() =>
      HttpResponse.json(
        body({
          months: [
            month({
              portalShare: null,
              credit: null,
              triageCorrections: null,
              churnContacts: null,
            }),
          ],
        }),
      ),
    );
    renderPage();

    expect(await screen.findByText("Nenhum dado neste período.")).toBeVisible();
    expect(screen.getByText(/^Fontes medidas desde:/)).toBeVisible();
    expect(
      screen.getByText(/^Pedidos aguardando o financeiro agora: \d+$/),
    ).toBeVisible();
  });

  it("shows the error state for a body that fails validation", async () => {
    const invalid: Record<string, unknown> = body();
    delete invalid.generatedAt;
    answerWith(() => HttpResponse.json(invalid));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as métricas.",
    );
    expect(screen.queryByText("50%")).toBeNull();
  });

  it("shows the access-denied state when the server answers 403", async () => {
    answerWith(() => HttpResponse.json({}, { status: 403 }));
    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "Você não tem acesso a esta página",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).toBeNull();
  });

  it("offers no export", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();
    await monthSection("nov/2026");

    expect(
      screen.queryByRole("button", { name: /exportar|baixar|pdf|planilha/i }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", { name: /exportar|baixar|pdf|planilha/i }),
    ).toBeNull();
  });
});

describe("the example source", () => {
  it("keeps the samples when only the dashboard reads the API", async () => {
    mode.source = "example";
    mode.dashboard = "api";
    let requests = 0;
    answerWith(() => {
      requests += 1;
      return HttpResponse.json(body());
    });
    renderPage();

    await monthSection("nov/2026");
    expect(screen.getByText(notice)).toBeVisible();
    expect(requests).toBe(0);
  });

  it("shows the sample notice and the example figures without any request", async () => {
    mode.source = "example";
    renderPage();

    const section = await monthSection("nov/2026");
    expect(screen.getByText(notice)).toBeVisible();
    expect(
      within(card(section, "Pedidos pelo portal")).getByText("50%"),
    ).toBeVisible();
  });
});
