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

const ready = () =>
  screen.findByRole("region", { name: "Participação do portal" });
const region = (name: string) => screen.getByRole("region", { name });
const customPeriod = () => {
  const form = screen.getByRole("form", { name: "Período personalizado" });
  return {
    from: within(form).getByLabelText("De"),
    to: within(form).getByLabelText("Até"),
    apply: within(form).getByRole("button", { name: "Aplicar" }),
  };
};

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
  it("shows 50% for 10 of 20 orders as the one hero figure, with the period footnote in Recife time", async () => {
    const received = answerWith(() => HttpResponse.json(body()));
    renderPage();

    const hero = await ready();
    expect(
      screen.getByRole("heading", { level: 1, name: "Métricas" }),
    ).toBeVisible();
    expect(within(hero).getByText("50%")).toBeVisible();
    expect(
      within(hero).getByText(
        "O portal respondeu por 50% dos pedidos do ERP em nov/2026.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Período: nov/2026 · Consulta às 14:32 de 09/12/2026 · ERP contado até 09/12/2026 13:05 · Última sincronização 09/12/2026 13:05",
      ),
    ).toBeVisible();
    expect(received).toEqual([metricsUrl]);
  });

  it("shows three supporting numbers under the hero", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();

    const hero = await ready();
    const row = (label: string) => {
      const item = within(hero).getByText(label).closest("div");
      if (!item) throw new Error(label);
      return item;
    };
    expect(row("Pedidos pelo portal")).toHaveTextContent(/10no período/);
    expect(row("Barrados pelo crédito")).toHaveTextContent(/44 decididos/);
    expect(row("Aguardando o financeiro")).toHaveTextContent(/3pedidos, agora/);
  });

  it("compares the share with the month before", async () => {
    answerWith(() =>
      HttpResponse.json(
        body({
          from: "2026-10",
          to: "2026-11",
          months: [
            month({
              month: "2026-10",
              portalShare: { ...portalShare, shareBasisPoints: 4200 },
            }),
            month(),
          ],
        }),
      ),
    );
    renderPage();

    const hero = await ready();
    expect(within(hero).getByText("+8 pp vs. mês anterior")).toBeVisible();
  });

  it("omits the update times the server did not give", async () => {
    answerWith(() =>
      HttpResponse.json(body({ erpCountedThrough: null, lastErpSyncAt: null })),
    );
    renderPage();

    await ready();
    expect(
      screen.getByText("Período: nov/2026 · Consulta às 14:32 de 09/12/2026"),
    ).toBeVisible();
  });

  it("shows — and the reason when the share is unavailable, never a made-up percentage", async () => {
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

    const hero = await ready();
    expect(within(hero).getByText("Indisponível")).toBeVisible();
    expect(
      within(hero).getByText(
        "O total de pedidos do ERP começou a ser contado em 01/12/2026.",
      ),
    ).toBeVisible();
    expect(within(hero).queryByText(/%/)).toBeNull();
  });

  it("shows — for a source that was not measured and a zero as 0", async () => {
    answerWith(() =>
      HttpResponse.json(
        body({
          months: [
            month({
              portalShare: null,
              triageCorrections: null,
              churnContacts: null,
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
            }),
          ],
        }),
      ),
    );
    renderPage();

    const hero = await ready();
    expect(
      within(hero).getByText("Pedidos pelo portal").closest("div"),
    ).toHaveTextContent(/—sem medição/);
    expect(
      within(hero).getByText("Barrados pelo crédito").closest("div"),
    ).toHaveTextContent(/00 decididos/);
    const quality = region("Qualidade e crédito");
    expect(
      within(quality).getByText("Nenhuma decisão registrada ainda."),
    ).toBeVisible();
    expect(within(quality).getByText(/Sem campos extraídos/)).toBeVisible();
  });

  it("draws credit decisions and PDF triage as one bar each", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();
    await ready();

    const quality = region("Qualidade e crédito");
    expect(
      within(quality).getByRole("img", {
        name: "3 aprovados e 1 recusados",
      }),
    ).toBeVisible();
    expect(
      within(quality).getByRole("img", {
        name: "18 de 21 campos sem correção",
      }),
    ).toBeVisible();
    expect(within(quality).getByText("75% aprovados")).toBeVisible();
  });

  it("keeps the month detail closed and lists the months newest first", async () => {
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
    await ready();

    const details = screen.getByText("Detalhe por mês").closest("details");
    expect(details).not.toHaveAttribute("open");
    const rows = within(
      screen.getByRole("table", { name: "Resumo mês a mês" }),
    ).getAllByRole("rowheader");
    expect(rows.map((row) => row.textContent)).toEqual([
      "dez/2026 em andamento",
      "nov/2026",
    ]);
  });

  it("says in view that a contact does not prove the purchase", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();

    await ready();
    expect(
      screen.getByText(
        "Clientes que compraram depois do contato (até 90 dias). Isso não mostra que o contato causou a compra.",
      ),
    ).toBeVisible();
    expect(screen.getAllByText(/causou/)).toHaveLength(1);
  });

  it("tells since when each source is measured", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();

    await ready();
    expect(
      screen.getByText(
        "Fontes medidas desde: pedidos 01/10/2026 · total do ERP 01/12/2026 · importações de PDF ainda sem medição · correções de contrato 20/11/2026 · contatos 10/11/2026",
      ),
    ).toBeVisible();
  });
});

describe("the period control", () => {
  it("applies a preset at once, ending at the current month", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const received = answerWith(() => HttpResponse.json(body()));
    renderPage();
    await ready();

    await user.click(screen.getByRole("button", { name: "3 meses" }));

    await waitFor(() => expect(received).toHaveLength(2));
    expect(received[1]).toBe(`${metricsUrl}?from=2026-10&to=2026-12`);
  });

  it("sends no query first, then asks once for the custom months", async () => {
    const received = answerWith(() => HttpResponse.json(body()));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderPage();
    await ready();

    await user.click(screen.getByText("Personalizar"));
    const { from, to, apply } = customPeriod();
    await user.selectOptions(from, "2026-10");
    await user.selectOptions(to, "2026-12");
    expect(received).toHaveLength(1);
    await user.click(apply);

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
    await ready();

    await user.click(screen.getByText("Personalizar"));
    await user.selectOptions(customPeriod().from, "2026-10");
    await user.selectOptions(customPeriod().to, "2026-10");
    await user.click(customPeriod().apply);

    expect(await screen.findByText("Nenhum dado neste período.")).toBeVisible();
    expect(customPeriod().from).toHaveValue("2026-10");
    expect(customPeriod().to).toHaveValue("2026-10");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Carregando…")).toBeNull();
  });

  it("starts the custom range at the period the server answered", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();
    await ready();

    const { from, to } = customPeriod();
    expect(from).toHaveValue("2026-11");
    expect(to).toHaveValue("2026-11");
  });

  it("does not offer an end before the start or a span over 12 months", async () => {
    answerWith(() => HttpResponse.json(body()));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderPage();
    await ready();
    const { from, to } = customPeriod();

    await user.selectOptions(from, "2026-10");
    expect(within(to).getByRole("option", { name: "set/2026" })).toBeDisabled();
    expect(within(to).getByRole("option", { name: "out/2026" })).toBeEnabled();

    await user.selectOptions(from, "2025-01");
    expect(within(to).getByRole("option", { name: "dez/2025" })).toBeEnabled();
    expect(within(to).getByRole("option", { name: "jan/2026" })).toBeDisabled();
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
    await ready();

    await user.click(screen.getByText("Personalizar"));
    await user.selectOptions(customPeriod().from, "2026-10");
    await user.click(customPeriod().apply);

    expect(await screen.findByText("Período inválido.")).toBeVisible();
  });
});

describe("the adoption chart", () => {
  it("draws the share per month with a table for screen readers", async () => {
    answerWith(() => HttpResponse.json(body()));
    renderPage();
    await ready();

    const table = screen.getByRole("table", {
      name: "Pedidos do portal e do ERP por mês",
    });
    expect(
      within(table).getByRole("row", { name: /nov\/2026 10 20 50%/ }),
    ).toBeInTheDocument();
  });

  it("shows a month without a measured share as a quiet placeholder, not as zero", async () => {
    answerWith(() =>
      HttpResponse.json(body({ months: [month({ portalShare: null })] })),
    );
    renderPage();
    await ready();

    const chart = region("Adoção do portal por mês");
    expect(
      within(chart).getByText(
        "Nenhum pedido do portal foi medido neste período.",
      ),
    ).toBeVisible();
    expect(
      within(chart).getByRole("row", { name: /nov\/2026 sem medição/ }),
    ).toBeInTheDocument();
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

    await ready();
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
    await ready();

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

    await ready();
    expect(screen.getByText(notice)).toBeVisible();
    expect(requests).toBe(0);
  });

  it("shows the sample notice and the example figures without any request", async () => {
    mode.source = "example";
    renderPage();

    const hero = await ready();
    expect(screen.getByText(notice)).toBeVisible();
    expect(within(hero).getByText("50%")).toBeVisible();
  });
});
