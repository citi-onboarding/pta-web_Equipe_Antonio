import { inspect } from "node:util";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  MonthDetail,
  MonthlyRevenue,
} from "@/features/sales-dashboard/types/sales-dashboard";
import { createApiClient } from "@/shared/lib/api/create-client";
import { addDays } from "@/shared/lib/civil-date";
import { server } from "@/shared/testing/msw/server";

import type { PortalRole } from "../navigation";
import { PortalClientsContext } from "../session/portal-clients";
import { DashboardPage } from "./dashboard-page";

const mode = vi.hoisted(() => ({
  source: "api" as "api" | "example",
  lookup: undefined as "api" | "example" | undefined,
}));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_SALES_DASHBOARD_SOURCE() {
        return mode.source;
      },
      // The weekly matters read contracts and the finance queue of the same
      // kind as the dashboard.
      get VITE_CONTRACTS_SOURCE() {
        return mode.source;
      },
      get VITE_ORDERS_SOURCE() {
        return mode.source;
      },
      get VITE_CUSTOMER_LOOKUP_SOURCE() {
        return mode.lookup ?? mode.source;
      },
    },
  };
});

const apiOrigin = "http://localhost:3001";
const weeklyUrl = `${apiOrigin}/api/v1/sales-dashboard/weekly-revenue`;
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;
const monthlyUrl = `${apiOrigin}/api/v1/sales-dashboard/monthly-revenue`;
const contractsUrl = `${apiOrigin}/api/v1/contracts`;
const queueUrl = `${apiOrigin}/api/v1/finance-queue`;
const notice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";
const greeting = /^(Bom dia|Boa tarde|Boa noite)$/;

/** The last closed week the API answers when no week is asked for. */
const LATEST = "2026-11-30";

/**
 * Week totals by weeks before the latest: the latest week totals
 * R$ 10.000,00 and the twelve before it R$ 12.000,00 down to R$ 1.000,00,
 * so the band runs from R$ 3.750,00 to R$ 9.250,00.
 */
function totalBefore(weeksBefore: number) {
  return weeksBefore === 0 ? 1_000_000 : (13 - weeksBefore) * 100_000;
}

function weeksBefore(start: string) {
  return Math.round(
    (Date.parse(`${LATEST}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
      (7 * 86_400_000),
  );
}

function weekBody(
  start: string,
  totalCents = totalBefore(weeksBefore(start)),
  previousTotalCents = totalBefore(weeksBefore(start) + 1),
) {
  const sellerA = Math.floor(totalCents * 0.4);
  const previousA = Math.floor(previousTotalCents * 0.5);
  const statePB = Math.floor(totalCents * 0.25);
  const previousPB = Math.floor(previousTotalCents * 0.25);
  return {
    week: { start, end: addDays(start, 6) },
    previousWeek: { start: addDays(start, -7), end: addDays(start, -1) },
    totalCents,
    previousTotalCents,
    bySeller: [
      {
        seller: "Seller B",
        totalCents: totalCents - sellerA,
        previousTotalCents: previousTotalCents - previousA,
      },
      {
        seller: "Seller A",
        totalCents: sellerA,
        previousTotalCents: previousA,
      },
    ],
    byState: [
      {
        state: "PE",
        totalCents: totalCents - statePB,
        previousTotalCents: previousTotalCents - previousPB,
      },
      { state: "PB", totalCents: statePB, previousTotalCents: previousPB },
    ],
  };
}

function customer(
  code: string,
  companyName: string,
  seller: string,
  receivables: { number: number; amountCents: number; daysOverdue: number }[],
) {
  return {
    customerCode: code,
    companyName,
    seller,
    state: "PE",
    overdueCents: receivables.reduce((sum, r) => sum + r.amountCents, 0),
    maxDaysOverdue: Math.max(...receivables.map((r) => r.daysOverdue)),
    receivables: receivables.map((receivable) => ({
      ...receivable,
      dueOn: addDays("2026-12-07", -receivable.daysOverdue),
    })),
  };
}

const overdue = {
  asOf: "2026-12-07",
  customers: [
    customer("C-3", "Gamma Supplies Ltd", "Seller B", [
      { number: 77, amountCents: 300_000, daysOverdue: 44 },
    ]),
    customer("C-1", "Alpha Electric Ltd", "Seller A", [
      { number: 81, amountCents: 100_000, daysOverdue: 20 },
      { number: 82, amountCents: 50_000, daysOverdue: 9 },
    ]),
    customer("C-2", "Beta Works Ltd", "Seller B", [
      { number: 90, amountCents: 20_000, daysOverdue: 1 },
    ]),
  ],
};

const monthlySeries: MonthlyRevenue = {
  currentMonth: "2026-12",
  currentMonthPartial: true,
  coverageStart: "2025-01-01",
  historyPending: 12,
  months: ["2025", "2026"].flatMap((year) =>
    Array.from({ length: 12 }, (_, index) => ({
      month: `${year}-${String(index + 1).padStart(2, "0")}`,
      totalCents: year === "2025" ? 10_000_000 : 20_000_000,
      previousYearCents: year === "2025" ? null : 10_000_000,
    })),
  ),
};

type Received = { url: string; authorization: string | null };
type WeeklyAnswer = (weekStart: string | null) => Response | Promise<Response>;

function problem(status: number, body: JsonBodyType = {}) {
  return HttpResponse.json(body, { status });
}

const notCovered = () => problem(400, { reason: "not_covered" });

/** Every week answers by its start; `latest` is the request without weekStart. */
const coveredWeeks: WeeklyAnswer = (weekStart) =>
  HttpResponse.json(weekBody(weekStart ?? LATEST));

type Answer = () => Response | Promise<Response>;

const noContracts = { asOf: "2026-12-07", contracts: [] };
const noOrders = { orders: [] };

function serveDashboard(
  options: {
    weekly?: WeeklyAnswer;
    overdueBody?: JsonBodyType;
    contracts?: Answer;
    queue?: Answer;
  } = {},
) {
  const received: Received[] = [];
  const weekly = options.weekly ?? coveredWeeks;
  server.use(
    http.get(weeklyUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return weekly(new URL(request.url).searchParams.get("weekStart"));
    }),
    http.get(overdueUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return HttpResponse.json(options.overdueBody ?? overdue);
    }),
    http.get(monthlyUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return HttpResponse.json(monthlySeries);
    }),
    http.get(contractsUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return options.contracts?.() ?? HttpResponse.json(noContracts);
    }),
    http.get(queueUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return options.queue?.() ?? HttpResponse.json(noOrders);
    }),
  );
  return received;
}

/** `weekStart` of each weekly request, `latest` for the one without it. */
function weeklyStarts(received: Received[]) {
  return received
    .filter(({ url }) => url.startsWith(weeklyUrl))
    .map(({ url }) => new URL(url).searchParams.get("weekStart") ?? "latest");
}

function holdResponse() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { pending, release };
}

function renderDashboard(role: PortalRole = "MANAGER") {
  // Fresh for a minute, as in the portal's client. The weekly query sets its
  // own retry (one, none for a week without data), run without delay here.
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
  const view = render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <MemoryRouter>
          <DashboardPage role={role} />
        </MemoryRouter>
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return { queryClient, unmount: view.unmount };
}

const region = (name: string | RegExp) => screen.getByRole("region", { name });
const chartRegion = () => region("Faturamento semana a semana");
const weekGroup = () =>
  within(chartRegion()).getByRole("group", { name: "Semanas do gráfico" });
const weekBars = () => within(weekGroup()).queryAllByRole("button");
const weekBar = (startDayMonth: string) =>
  within(weekGroup()).getByRole("button", {
    name: new RegExp(`^Semana de ${startDayMonth} `),
  });
const revenueIndicator = () => region(/^Faturamento (·|da semana)/);
const overdueIndicator = () => region("Hoje · em atraso");
const analysisCard = () => region("Análise de vendas");
const overdueCard = () => region("Clientes em atraso");

async function chartReady() {
  return within(chartRegion()).findByRole("group", {
    name: "Semanas do gráfico",
  });
}

async function openWindow(card: HTMLElement, name: string) {
  await userEvent.click(within(card).getByRole("button", { name: "Ver tudo" }));
  return within(await screen.findByRole("dialog", { name }));
}

beforeEach(() => {
  mode.source = "api";
});
afterEach(() => {
  mode.source = "api";
  vi.useRealTimers();
});

describe("DashboardPage heading and sections", () => {
  it("opens with the date in Recife, the greeting and the sections in order", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T09:30:00-03:00"));
    serveDashboard();
    renderDashboard();

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent("Bom dia");
    expect(screen.getByText("Segunda, 7 de dezembro")).toBeInTheDocument();
    expect(
      screen
        .getByText("Segunda, 7 de dezembro")
        .compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await chartReady();
    await screen.findByText("R$ 4.700,00 vencidos");

    const order = screen
      .getAllByRole("heading")
      .map((element) => element.textContent);
    expect(order).toEqual(
      expect.arrayContaining([
        "Bom dia",
        "Faturamento semana a semana",
        "Faturamento · semana de 30/11 a 06/12",
        "Hoje · em atraso",
        "Detalhes da semana",
        "Análise de vendas",
        "Clientes em atraso",
        "Evolução mensal",
      ]),
    );
    const positions = [
      "Bom dia",
      "Faturamento semana a semana",
      "Faturamento · semana de 30/11 a 06/12",
      "Hoje · em atraso",
      "Detalhes da semana",
      "Análise de vendas",
      "Clientes em atraso",
      "Evolução mensal",
    ].map((text) => order.indexOf(text));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
    expect(screen.queryByText(/risco de perda/i)).not.toBeInTheDocument();
  });

  it("greets in the afternoon and at night by the hour in Recife", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T12:00:00-03:00"));
    serveDashboard();
    renderDashboard();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Boa tarde",
    );
    await chartReady();
  });

  it("calls only the routes open to managers, with the session token", async () => {
    const received = serveDashboard();
    renderDashboard("MANAGER");
    expect(
      screen.getByRole("heading", { level: 1, name: greeting }),
    ).toBeInTheDocument();
    await chartReady();
    await screen.findByText("R$ 4.700,00 vencidos");
    await within(region("Evolução mensal")).findByRole("img", {
      name: /faturamento mensal/i,
    });

    const paths = new Set(received.map(({ url }) => new URL(url).pathname));
    expect([...paths].sort()).toEqual([
      "/api/v1/contracts",
      "/api/v1/sales-dashboard/monthly-revenue",
      "/api/v1/sales-dashboard/overdue-customers",
      "/api/v1/sales-dashboard/weekly-revenue",
    ]);
    expect(
      received.every(
        ({ authorization }) => authorization === "Bearer manager-token",
      ),
    ).toBe(true);
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });
});

describe("DashboardPage requests by role", () => {
  it("never asks finance's dashboard for contracts, and nothing is refused", async () => {
    const received = serveDashboard({
      contracts: () => problem(403, { title: "Forbidden" }),
    });
    const statuses: number[] = [];
    const listen = ({ response }: { response: Response }) => {
      statuses.push(response.status);
    };
    server.events.on("response:mocked", listen);
    renderDashboard("FINANCE");
    await chartReady();
    await screen.findByText("R$ 4.700,00 vencidos");
    await within(region("Pautas da semana")).findByRole("list", {
      name: "Pautas da semana",
    });
    await within(region("Evolução mensal")).findByRole("img", {
      name: /faturamento mensal/i,
    });
    server.events.removeListener("response:mocked", listen);

    const paths = new Set(received.map(({ url }) => new URL(url).pathname));
    expect([...paths].sort()).toEqual([
      "/api/v1/finance-queue",
      "/api/v1/sales-dashboard/monthly-revenue",
      "/api/v1/sales-dashboard/overdue-customers",
      "/api/v1/sales-dashboard/weekly-revenue",
    ]);
    expect(statuses).not.toContain(403);
    expect(
      received.every(
        ({ authorization }) => authorization === "Bearer manager-token",
      ),
    ).toBe(true);
  });
});

const sampleContracts = {
  asOf: "2026-12-07",
  contracts: [
    {
      number: "CT-44",
      customer: { code: "EX-C44", companyName: "Contract Only Ltd" },
      endsOn: "2027-01-09",
      noticeDeadline: "2026-11-09",
      situation: "notice_overdue",
      hasAmendment: false,
    },
    {
      number: "CT-01",
      customer: { code: "C-1", companyName: "Alpha Electric Ltd" },
      endsOn: "2027-02-01",
      noticeDeadline: "2026-12-20",
      situation: "notify_by",
      hasAmendment: false,
    },
  ],
};

function queueOrder(code: string, companyName: string, forwardedAt: string) {
  return {
    id: crypto.randomUUID(),
    customer: { code, companyName },
    seller: "V004",
    totalCents: 338_490,
    availableCents: 182_785,
    creditLimitCents: 1_000_000,
    exceedsCents: 155_705,
    exceedsBasisPoints: 1558,
    withinApprovalCeiling: true,
    justification: "Sample justification.",
    forwardedAt,
  };
}

const agendaCard = () => region("Pautas da semana");

async function openAgenda() {
  const card = within(agendaCard());
  await card.findByRole("list", { name: "Pautas da semana" });
  await userEvent.click(card.getByRole("button", { name: "Ver tudo" }));
  return within(
    await screen.findByRole("dialog", { name: "Pautas da semana" }),
  );
}

const plainText = (text: string | null) =>
  (text ?? "").replaceAll(String.fromCharCode(0xa0), " ");

describe("DashboardPage weekly matters", () => {
  it("groups and orders the manager's matters, with a subtitle", async () => {
    serveDashboard({ contracts: () => HttpResponse.json(sampleContracts) });
    renderDashboard("MANAGER");

    expect(
      await screen.findByText("4 assuntos pedem a sua atenção."),
    ).toBeVisible();
    const card = within(agendaCard());
    expect(card.getByText("0 de 4 tratados")).toBeVisible();
    // The card shows two matters without controls and fades the second.
    const preview = card.getByRole("list", { name: "Pautas da semana" });
    expect(within(preview).getAllByRole("listitem")).toHaveLength(2);
    expect(preview).toHaveClass("ui-fade-cut");
    expect(within(preview).queryByRole("button")).toBeNull();

    const window = await openAgenda();
    const items = within(
      window.getByRole("list", { name: "Pautas da semana" }),
    ).getAllByRole("listitem");
    expect(items.map((item) => plainText(item.textContent))).toEqual([
      expect.stringMatching(
        /^Prazo de aviso vencidoContract Only LtdO prazo para avisar sobre a renovação venceu em 09\/11\/2026\. O contrato CT-44 termina em 09\/01\/2027\./,
      ),
      expect.stringMatching(
        /^Avisar até 20\/12\/2026Em atraso2 sinais ligadosAlpha Electric Ltd · Seller A.*Tem R\$ 1\.500,00 vencidos; o título mais antigo venceu há 20 dias\.2 títulos vencidos/,
      ),
      expect.stringMatching(/^Em atrasoGamma Supplies Ltd · Seller B/),
      expect.stringMatching(/^Em atrasoBeta Works Ltd · Seller B/),
    ]);
    // A contract without a seller in the other lists has no Falar com.
    expect(
      within(items[0]).queryByRole("button", { name: /^Falar com/ }),
    ).toBeNull();
    expect(
      within(items[1]).getByRole("button", {
        name: "Falar com Seller A sobre Alpha Electric Ltd",
      }),
    ).toBeVisible();
    expect(
      within(items[1]).getByRole("link", {
        name: "Ver ficha de Alpha Electric Ltd",
      }),
    ).toHaveAttribute("href", "/clientes/C-1");
  });

  it("gives finance overdue customers and waiting orders, never contracts", async () => {
    const received = serveDashboard({
      queue: () =>
        HttpResponse.json({
          orders: [
            queueOrder("C-2", "Beta Works Ltd", "2026-12-04T13:30:00Z"),
            queueOrder("C-2", "Beta Works Ltd", "2026-12-02T13:00:00Z"),
          ],
        }),
    });
    renderDashboard("FINANCE");

    const window = await openAgenda();
    const items = within(
      window.getByRole("list", { name: "Pautas da semana" }),
    ).getAllByRole("listitem");
    expect(plainText(items[0].textContent)).toMatch(
      /^Em atrasoNa fila do financeiro2 sinais ligadosBeta Works Ltd · Seller B.*2 pedidos esperam a decisão do financeiro; o mais antigo desde 02\/12\./,
    );
    expect(received.some(({ url }) => url.startsWith(contractsUrl))).toBe(
      false,
    );
  });

  it("links no record when the customer search reads the other kind of data", async () => {
    mode.lookup = "example";
    try {
      serveDashboard();
      renderDashboard("MANAGER");
      const window = await openAgenda();
      expect(
        window.getAllByRole("button", { name: /^Já tratei:/ }),
      ).toHaveLength(3);
      expect(window.queryByRole("link", { name: /^Ver ficha/ })).toBeNull();
    } finally {
      mode.lookup = undefined;
    }
  });

  it("stops at five matters", async () => {
    serveDashboard({
      overdueBody: {
        asOf: "2026-12-07",
        customers: Array.from({ length: 8 }, (_, index) =>
          customer(`C-${index}`, `Company ${index}`, "Seller A", [
            { number: index, amountCents: 10_000, daysOverdue: 10 + index },
          ]),
        ),
      },
    });
    renderDashboard("MANAGER");

    const window = await openAgenda();
    const items = within(
      window.getByRole("list", { name: "Pautas da semana" }),
    ).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(
      [7, 6, 5, 4, 3].map((index) =>
        expect.stringContaining(`Company ${index}`),
      ),
    );
    expect(window.getByText("0 de 5 tratados")).toBeVisible();
  });

  it("counts every matter, not only the five shown", async () => {
    const copied: string[] = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          copied.push(text);
        },
      },
    });
    try {
      serveDashboard({
        overdueBody: {
          asOf: "2026-12-07",
          customers: Array.from({ length: 8 }, (_, index) =>
            customer(`C-${index}`, `Company ${index}`, "Seller A", [
              { number: index, amountCents: 10_000, daysOverdue: 10 + index },
            ]),
          ),
        },
      });
      renderDashboard("MANAGER");

      expect(
        await screen.findByText("8 assuntos pedem a sua atenção."),
      ).toBeVisible();
      expect(
        within(agendaCard()).getByText("Os 5 mais urgentes de 8 assuntos."),
      ).toBeVisible();

      const window = await openAgenda();
      expect(
        window.getByText("Os 5 mais urgentes de 8 assuntos."),
      ).toBeVisible();
      for (const button of window.getAllByRole("button", {
        name: /^Já tratei:/,
      }))
        await userEvent.click(button);
      expect(window.getByText("5 de 5 tratados")).toBeVisible();
      // Three matters still wait beyond the list, so the subtitle stays.
      expect(
        screen.getByText("3 assuntos pedem a sua atenção."),
      ).toBeInTheDocument();
      await userEvent.keyboard("{Escape}");

      await userEvent.click(
        screen.getByRole("button", { name: "Resumo da semana" }),
      );
      const summary = within(
        await screen.findByRole("dialog", { name: "Resumo da semana" }),
      );
      expect(
        (
          summary.getByRole("textbox", {
            name: "Revise antes de copiar",
          }) as HTMLTextAreaElement
        ).value,
      ).toContain("8 assuntos na pauta desta semana.");
    } finally {
      Reflect.deleteProperty(navigator, "clipboard");
    }
  });

  it("keeps an order waiting for finance ahead of many overdue customers", async () => {
    serveDashboard({
      overdueBody: {
        asOf: "2026-12-07",
        customers: Array.from({ length: 7 }, (_, index) =>
          customer(`C-${index}`, `Company ${index}`, "Seller A", [
            { number: index, amountCents: 10_000, daysOverdue: 10 + index },
          ]),
        ),
      },
      queue: () =>
        HttpResponse.json({
          orders: [queueOrder("Q-1", "Queue Only Ltd", "2026-12-04T13:30:00Z")],
        }),
    });
    renderDashboard("FINANCE");

    const window = await openAgenda();
    const items = within(
      window.getByRole("list", { name: "Pautas da semana" }),
    ).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(plainText(items[0].textContent)).toMatch(
      /^Na fila do financeiroQueue Only Ltd/,
    );
    expect(screen.getByText("8 assuntos pedem a sua atenção.")).toBeVisible();
  });

  it("marks a matter as handled only in the page", async () => {
    const received = serveDashboard();
    renderDashboard("MANAGER");
    expect(
      await screen.findByText("3 assuntos pedem a sua atenção."),
    ).toBeVisible();
    const before = received.length;

    const window = await openAgenda();
    const handled = window.getByRole("button", {
      name: "Já tratei: Gamma Supplies Ltd",
    });
    expect(handled).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(handled);
    expect(handled).toHaveAttribute("aria-pressed", "true");
    expect(window.getByText("1 de 3 tratados")).toBeVisible();
    expect(window.getAllByText("Tratado")).toHaveLength(1);
    expect(
      screen.getByText("2 assuntos pedem a sua atenção."),
    ).toBeInTheDocument();

    await userEvent.click(handled);
    expect(handled).toHaveAttribute("aria-pressed", "false");
    expect(window.getByText("0 de 3 tratados")).toBeVisible();
    expect(received).toHaveLength(before);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("keeps no mark once the page is opened again", async () => {
    serveDashboard();
    const first = renderDashboard("MANAGER");
    const window = await openAgenda();
    await userEvent.click(
      window.getByRole("button", { name: "Já tratei: Gamma Supplies Ltd" }),
    );
    expect(window.getByText("1 de 3 tratados")).toBeVisible();
    first.unmount();

    renderDashboard("MANAGER");
    expect(
      await within(agendaCard()).findByText("0 de 3 tratados"),
    ).toBeVisible();
  });

  it("shows only an error, without a subtitle, when a source fails, and retries only it", async () => {
    let contractsFail = true;
    const received = serveDashboard({
      contracts: () =>
        contractsFail
          ? problem(500)
          : HttpResponse.json({ asOf: "2026-12-07", contracts: [] }),
    });
    renderDashboard("MANAGER");

    const card = within(agendaCard());
    expect(
      await card.findByText("Não foi possível montar as pautas."),
    ).toBeVisible();
    expect(
      screen.queryByText(/pedem a sua atenção|pede a sua atenção/),
    ).toBeNull();
    // The other blocks keep their figures.
    expect(screen.getByText("R$ 4.700,00 vencidos")).toBeVisible();
    await chartReady();

    const overdueBefore = received.filter(({ url }) =>
      url.startsWith(overdueUrl),
    ).length;
    contractsFail = false;
    await userEvent.click(card.getByRole("button", { name: "Tentar de novo" }));
    expect(await card.findByText("0 de 3 tratados")).toBeVisible();
    expect(
      received.filter(({ url }) => url.startsWith(overdueUrl)),
    ).toHaveLength(overdueBefore);
    expect(
      screen.getByText("3 assuntos pedem a sua atenção."),
    ).toBeInTheDocument();
  });

  it("says when nothing needs attention, without a subtitle", async () => {
    serveDashboard({ overdueBody: { asOf: "2026-12-07", customers: [] } });
    renderDashboard("MANAGER");
    expect(
      await within(agendaCard()).findByText(
        "Nenhum assunto pede a sua atenção agora.",
      ),
    ).toBeVisible();
    expect(screen.queryByText(/a sua atenção\.$/)).toBeNull();
  });

  it("shows loading in the card while a source is pending, without a count", async () => {
    const held = holdResponse();
    serveDashboard({
      contracts: async () => {
        await held.pending;
        return HttpResponse.json(noContracts);
      },
    });
    renderDashboard("MANAGER");
    await screen.findByText("R$ 4.700,00 vencidos");
    expect(within(agendaCard()).getByRole("status")).toHaveTextContent(
      "Carregando…",
    );
    expect(screen.queryByText(/a sua atenção\.$/)).toBeNull();
    held.release();
    expect(
      await screen.findByText("3 assuntos pedem a sua atenção."),
    ).toBeVisible();
  });
});

describe("DashboardPage Falar com", () => {
  it("prepares a message without amounts and a WhatsApp link without a number", async () => {
    const received = serveDashboard();
    renderDashboard("MANAGER");
    const window = await openAgenda();
    const before = received.length;

    await userEvent.click(
      window.getByRole("button", {
        name: "Falar com Seller B sobre Gamma Supplies Ltd",
      }),
    );
    const message = within(
      await screen.findByRole("dialog", { name: "Mensagem para Seller B" }),
    );
    const field = message.getByRole("textbox", {
      name: "Revise o texto antes de enviar",
    });
    expect(field).toHaveValue(
      "Seller B, sobre o cliente Gamma Supplies Ltd: há pagamentos em atraso. Consegue falar com eles esta semana e me contar como foi?",
    );
    expect((field as HTMLTextAreaElement).value).not.toMatch(/R\$|\d/);
    expect(
      message.getByText(/O portal não envia nada sozinho\./),
    ).toBeVisible();

    await userEvent.type(field, " Obrigado.");
    const link = message.getByRole("link", {
      name: "Abrir no WhatsApp (abre numa nova aba)",
    });
    expect(link).toHaveAttribute(
      "href",
      `https://wa.me/?text=${encodeURIComponent(
        "Seller B, sobre o cliente Gamma Supplies Ltd: há pagamentos em atraso. Consegue falar com eles esta semana e me contar como foi? Obrigado.",
      )}`,
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(received).toHaveLength(before);

    await userEvent.click(message.getByRole("button", { name: "Cancelar" }));
    expect(
      screen.queryByRole("dialog", { name: "Mensagem para Seller B" }),
    ).toBeNull();
  });
});

describe("DashboardPage Resumo da semana", () => {
  function stubClipboard(writeText: (text: string) => Promise<void>) {
    const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    return () => {
      if (original) Object.defineProperty(navigator, "clipboard", original);
      else Reflect.deleteProperty(navigator, "clipboard");
    };
  }

  it("builds the text from the figures on screen and copies the edited text", async () => {
    const copied: string[] = [];
    const restore = stubClipboard(async (text) => {
      copied.push(text);
    });
    try {
      serveDashboard();
      renderDashboard("MANAGER");
      await screen.findByText("3 assuntos pedem a sua atenção.");
      await userEvent.click(
        await screen.findByRole("button", { name: "Resumo da semana" }),
      );
      const summary = within(
        await screen.findByRole("dialog", { name: "Resumo da semana" }),
      );
      const field = summary.getByRole("textbox", {
        name: "Revise antes de copiar",
      });
      expect(plainText((field as HTMLTextAreaElement).value)).toBe(
        [
          "Semana de 30/11 a 06/12: faturamento de R$ 10.000,00 (−16,7% sobre a semana anterior), acima do normal. Seller B liderou com R$ 6.000,00.",
          "Hoje: 3 clientes com títulos vencidos (R$ 4.700,00).",
          "3 assuntos na pauta desta semana.",
        ].join("\n"),
      );

      await userEvent.type(field, " Fim.");
      await userEvent.click(
        summary.getByRole("button", { name: "Copiar resumo" }),
      );
      expect(await summary.findByRole("status")).toHaveTextContent(
        "Resumo copiado.",
      );
      expect(copied).toHaveLength(1);
      expect(copied[0].endsWith("3 assuntos na pauta desta semana. Fim.")).toBe(
        true,
      );
    } finally {
      restore();
    }
  });

  it("announces when the browser refuses to copy", async () => {
    const restore = stubClipboard(() =>
      Promise.reject(new Error("Not allowed")),
    );
    try {
      serveDashboard();
      renderDashboard("MANAGER");
      await userEvent.click(
        await screen.findByRole("button", { name: "Resumo da semana" }),
      );
      const summary = within(
        await screen.findByRole("dialog", { name: "Resumo da semana" }),
      );
      await userEvent.click(
        summary.getByRole("button", { name: "Copiar resumo" }),
      );
      expect(await summary.findByRole("alert")).toHaveTextContent(
        "Não foi possível copiar. Selecione o texto e copie manualmente.",
      );
      expect(
        summary.getByRole("textbox", { name: "Revise antes de copiar" }),
      ).toBeVisible();
    } finally {
      restore();
    }
  });

  it("offers no summary before the selected week loads", async () => {
    const held = holdResponse();
    serveDashboard({
      weekly: async (weekStart) => {
        await held.pending;
        return HttpResponse.json(weekBody(weekStart ?? LATEST));
      },
    });
    renderDashboard("MANAGER");
    expect(
      screen.queryByRole("button", { name: "Resumo da semana" }),
    ).toBeNull();
    held.release();
    expect(
      await screen.findByRole("button", { name: "Resumo da semana" }),
    ).toBeVisible();
  });
});

describe("DashboardPage weekly chart", () => {
  it("draws thirteen weeks from seven requests, the newest selected", async () => {
    const received = serveDashboard();
    renderDashboard();
    await chartReady();

    expect(weeklyStarts(received).sort()).toEqual(
      [
        "latest",
        "2026-11-16",
        "2026-11-02",
        "2026-10-19",
        "2026-10-05",
        "2026-09-21",
        "2026-09-07",
      ].sort(),
    );
    const bars = weekBars();
    expect(bars).toHaveLength(13);
    expect(bars[0]).toHaveAccessibleName(
      /^Semana de 07\/09 a 13\/09, R\$\s1\.000,00/,
    );
    expect(bars[11]).toHaveAccessibleName(
      /^Semana de 23\/11 a 29\/11, R\$\s12\.000,00/,
    );
    expect(bars[12]).toHaveAccessibleName(
      /^Semana de 30\/11 a 06\/12, R\$\s10\.000,00/,
    );
    expect(bars.map((bar) => bar.getAttribute("aria-pressed"))).toEqual([
      ...Array.from({ length: 12 }, () => "false"),
      "true",
    ]);
    expect(within(bars[12]).getByText("30/11")).toBeInTheDocument();
    expect(
      within(chartRegion()).getByText(
        "Toque numa semana para ver os detalhes dela",
      ),
    ).toBeInTheDocument();
  });

  it("never draws a week without data, nor a zero for it", async () => {
    serveDashboard({
      weekly: (weekStart) =>
        weekStart === "2026-09-21" || weekStart === "2026-09-07"
          ? notCovered()
          : coveredWeeks(weekStart),
    });
    renderDashboard();
    await chartReady();

    const names = weekBars().map((bar) => bar.getAttribute("aria-label"));
    expect(names).toHaveLength(9);
    expect(names[0]).toMatch(/^Semana de 05\/10 /);
    for (const missing of ["07/09", "14/09", "21/09", "28/09"])
      expect(names.join()).not.toContain(`Semana de ${missing}`);
    expect(within(chartRegion()).queryByText(/R\$\s0,00/)).toBeNull();
    expect(
      within(chartRegion()).getAllByText("sem dados").length,
    ).toBeGreaterThanOrEqual(4);
    // Fewer than twelve weeks before the newest: no band.
    expect(within(chartRegion()).queryByText(/^Faixa normal/)).toBeNull();
    expect(within(revenueIndicator()).queryByText(/do normal$/)).toBeNull();
  });

  it("leaves a failed week out and adds it back after Tentar de novo", async () => {
    let failing = true;
    const received = serveDashboard({
      weekly: (weekStart) =>
        weekStart === "2026-10-19" && failing
          ? problem(500)
          : coveredWeeks(weekStart),
    });
    renderDashboard();
    await chartReady();

    const chart = within(chartRegion());
    expect(await chart.findByRole("alert")).toHaveTextContent(
      "Algumas semanas não carregaram.",
    );
    // 19/10 and 12/10 failed with it; 26/10 was read before it.
    expect(weekBars()).toHaveLength(10);
    expect(
      weekBars()
        .map((bar) => bar.getAttribute("aria-label"))
        .join(),
    ).not.toMatch(/Semana de (26|19|12)\/10/);
    expect(chart.queryByText(/^Faixa normal/)).toBeNull();
    // One automatic retry, then the failure stays.
    expect(
      weeklyStarts(received).filter((start) => start === "2026-10-19"),
    ).toHaveLength(2);

    failing = false;
    await userEvent.click(
      chart.getByRole("button", { name: "Tentar de novo" }),
    );

    await waitFor(() => expect(weekBars()).toHaveLength(13));
    expect(chart.queryByRole("alert")).not.toBeInTheDocument();
    expect(chart.getByText(/^Faixa normal/)).toBeInTheDocument();
  });

  it("shows only an error when the newest week cannot load", async () => {
    const received = serveDashboard({ weekly: () => problem(500) });
    renderDashboard();

    const chart = within(chartRegion());
    expect(await chart.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar o faturamento das semanas.",
    );
    expect(chart.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
    expect(
      chart.queryByRole("group", { name: "Semanas do gráfico" }),
    ).toBeNull();
    expect(weeklyStarts(received).every((start) => start === "latest")).toBe(
      true,
    );
    expect(chart.queryByText(/R\$/)).toBeNull();
  });

  it("says there is no data when the newest week is not covered", async () => {
    serveDashboard({ weekly: notCovered });
    renderDashboard();

    expect(
      await within(chartRegion()).findByText("Sem dados para estas semanas"),
    ).toBeInTheDocument();
    expect(
      await within(revenueIndicator()).findByText("Sem dados para esta semana"),
    ).toBeInTheDocument();
  });

  it("shows loading in the chart and the indicator, without amounts", async () => {
    const hold = holdResponse();
    serveDashboard({
      weekly: async (weekStart) => {
        await hold.pending;
        return coveredWeeks(weekStart);
      },
    });
    renderDashboard();

    try {
      expect(within(chartRegion()).getByRole("status")).toHaveTextContent(
        "Carregando…",
      );
      expect(within(revenueIndicator()).getByRole("status")).toHaveTextContent(
        "Carregando…",
      );
      expect(within(chartRegion()).queryByText(/R\$/)).toBeNull();
    } finally {
      hold.release();
    }
    await chartReady();
  });

  it("draws the band, its sentence and the label of the selected week", async () => {
    const received = serveDashboard();
    renderDashboard();
    await chartReady();

    const chart = within(chartRegion());
    expect(
      chart.getByText(
        "Faixa normal: metade central das 12 semanas anteriores, de R$ 3.750,00 a R$ 9.250,00",
        { normalizer: (text) => text.replace(/\s+/g, " ") },
      ),
    ).toBeInTheDocument();
    for (const legend of [
      "Abaixo da faixa",
      "Na faixa normal",
      "Acima da faixa",
      "Semana escolhida",
    ])
      expect(chart.getByText(legend)).toBeInTheDocument();
    expect(weekBar("30/11")).toHaveAccessibleName(/acima da faixa normal$/);
    expect(weekBar("07/09")).toHaveAccessibleName(/abaixo da faixa normal$/);
    expect(
      await within(revenueIndicator()).findByText("Acima do normal"),
    ).toBeInTheDocument();

    // The week of R$ 5.000,00 is eight weeks before the newest: an even week.
    const before = received.length;
    await userEvent.click(weekBar("05/10"));

    expect(
      await within(revenueIndicator()).findByText("Dentro do normal"),
    ).toBeInTheDocument();
    expect(
      chart.getByText(/^Faixa normal: .* de R\$\s3\.750,00 a R\$\s9\.250,00$/),
    ).toBeInTheDocument();
    expect(received.length).toBe(before);
  });

  it("selects weeks with the keyboard and the pointer; an odd week asks for its breakdowns", async () => {
    const received = serveDashboard();
    renderDashboard();
    await chartReady();
    const user = userEvent.setup();

    const bars = weekBars();
    expect(bars.filter((bar) => bar.tabIndex === 0)).toEqual([bars[12]]);
    bars[12].focus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(bars[10]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(bars[0]).toHaveFocus();
    await user.keyboard("{End}{ArrowLeft}{ArrowLeft}");
    expect(bars[10]).toHaveFocus();
    const before = received.length;
    await user.keyboard("{Enter}");

    expect(bars[10]).toHaveAttribute("aria-pressed", "true");
    expect(bars[12]).toHaveAttribute("aria-pressed", "false");
    expect(bars[10]).toHaveAttribute("tabindex", "0");
    expect(
      bars[10].querySelector("[data-amount]")?.getAttribute("data-amount"),
    ).toMatch(/^R\$\s11\smil$/);
    expect(bars[12].querySelector("[data-amount]")).toBeNull();
    expect(
      await screen.findByRole("region", {
        name: "Faturamento · semana de 16/11 a 22/11",
      }),
    ).toBeInTheDocument();
    expect(received.length).toBe(before);

    await user.click(bars[11]);
    expect(
      await screen.findByRole("region", {
        name: "Faturamento · semana de 23/11 a 29/11",
      }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(weeklyStarts(received.slice(before))).toEqual(["2026-11-23"]),
    );
    expect(
      await within(analysisCard()).findByText("R$ 12.000,00"),
    ).toBeInTheDocument();
  });
});

describe("DashboardPage window over time", () => {
  it("follows a week that closes while the page is open", async () => {
    let latest = LATEST;
    serveDashboard({
      weekly: (weekStart) => HttpResponse.json(weekBody(weekStart ?? latest)),
    });
    const { queryClient } = renderDashboard();
    await chartReady();

    latest = "2026-12-07";
    await queryClient.refetchQueries({
      queryKey: ["sales-dashboard", "api", "weekly-revenue", "latest"],
    });

    await waitFor(() =>
      expect(weekBar("07/12")).toHaveAttribute("aria-pressed", "true"),
    );
    expect(weekBars()).toHaveLength(13);
    expect(weekBars()[0]).toHaveAccessibleName(/^Semana de 14\/09 /);
    expect(
      await screen.findByRole("region", {
        name: "Faturamento · semana de 07/12 a 13/12",
      }),
    ).toBeInTheDocument();
  });

  it("hides a week whose refresh fails after it was drawn", async () => {
    let failing = false;
    serveDashboard({
      weekly: (weekStart) =>
        weekStart === "2026-11-16" && failing
          ? problem(500)
          : coveredWeeks(weekStart),
    });
    const { queryClient } = renderDashboard();
    await chartReady();
    expect(weekBars()).toHaveLength(13);

    failing = true;
    await queryClient.refetchQueries({
      queryKey: ["sales-dashboard", "api", "weekly-revenue", "2026-11-16"],
    });

    await waitFor(() => expect(weekBars()).toHaveLength(10));
    const names = weekBars()
      .map((bar) => bar.getAttribute("aria-label"))
      .join();
    expect(names).not.toMatch(/Semana de (23|16|09)\/11/);
    expect(
      within(chartRegion()).getByText("Algumas semanas não carregaram."),
    ).toBeInTheDocument();
  });
});

describe("DashboardPage older weeks", () => {
  it("moves the window thirteen weeks back and returns without asking again", async () => {
    const received = serveDashboard();
    renderDashboard();
    await chartReady();
    const chart = within(chartRegion());
    const newer = chart.getByRole("button", { name: "Semanas seguintes" });
    expect(newer).toHaveAttribute("aria-disabled", "true");

    const before = received.length;
    await userEvent.click(
      chart.getByRole("button", { name: "Semanas anteriores" }),
    );

    await waitFor(() => expect(weekBar("31/08")).toBeInTheDocument());
    expect(weeklyStarts(received.slice(before)).sort()).toEqual(
      [
        "2026-08-31",
        "2026-08-17",
        "2026-08-03",
        "2026-07-20",
        "2026-07-06",
        "2026-06-22",
        "2026-06-08",
      ].sort(),
    );
    expect(weekBars()).toHaveLength(13);
    expect(weekBar("31/08")).toHaveAttribute("aria-pressed", "true");
    expect(
      await screen.findByRole("region", {
        name: "Faturamento · semana de 31/08 a 06/09",
      }),
    ).toBeInTheDocument();
    expect(newer).not.toHaveAttribute("aria-disabled");

    const afterBack = received.length;
    await userEvent.click(newer);
    await waitFor(() =>
      expect(weekBar("30/11")).toHaveAttribute("aria-pressed", "true"),
    );
    expect(received.length).toBe(afterBack);
  });

  it("does not go further back where the API stops the history", async () => {
    const received = serveDashboard({
      weekly: (weekStart) =>
        weekStart === "2026-09-07" ? notCovered() : coveredWeeks(weekStart),
    });
    renderDashboard();
    await chartReady();
    const older = within(chartRegion()).getByRole("button", {
      name: "Semanas anteriores",
    });

    expect(older).toHaveAttribute("aria-disabled", "true");
    const before = received.length;
    await userEvent.click(older);
    expect(received.length).toBe(before);
  });

  it("shows no figure for a window whose newest week has no data", async () => {
    const received = serveDashboard({
      weekly: (weekStart) =>
        weekStart !== null && weekStart < "2026-09-01"
          ? notCovered()
          : coveredWeeks(weekStart),
    });
    renderDashboard();
    await chartReady();
    await userEvent.click(
      within(chartRegion()).getByRole("button", { name: "Semanas anteriores" }),
    );

    expect(
      await within(chartRegion()).findByText("Sem dados para estas semanas"),
    ).toBeInTheDocument();
    expect(
      await within(revenueIndicator()).findByText("Sem dados para esta semana"),
    ).toBeInTheDocument();
    expect(
      within(revenueIndicator()).queryByRole("button", {
        name: "Tentar novamente",
      }),
    ).toBeNull();
    expect(
      weeklyStarts(received).filter((start) => start === "2026-08-31"),
    ).toHaveLength(1);
    expect(
      within(chartRegion()).getByRole("button", { name: "Semanas seguintes" }),
    ).not.toHaveAttribute("aria-disabled");
  });
});

describe("DashboardPage indicators", () => {
  it("shows the selected week and today's overdue position", async () => {
    serveDashboard();
    renderDashboard();

    const revenue = await screen.findByRole("region", {
      name: "Faturamento · semana de 30/11 a 06/12",
    });
    expect(await within(revenue).findByText("R$ 10.000,00")).toBeVisible();
    expect(
      within(revenue).getByText(
        "−16,7% sobre a semana anterior (R$ 12.000,00)",
        { normalizer: (text) => text.replace(/\s+/g, " ") },
      ),
    ).toBeInTheDocument();
    const today = overdueIndicator();
    expect(await within(today).findByText("3 clientes")).toBeVisible();
    expect(within(today).getByText("R$ 4.700,00 vencidos")).toBeVisible();
    expect(
      within(today).getByRole("button", { name: "Ver lista" }),
    ).toBeVisible();
  });

  it("keeps today's overdue position when another week is selected", async () => {
    const received = serveDashboard();
    renderDashboard();
    await chartReady();
    await within(overdueIndicator()).findByText("3 clientes");

    await userEvent.click(weekBar("16/11"));

    expect(
      await screen.findByRole("region", {
        name: "Faturamento · semana de 16/11 a 22/11",
      }),
    ).toBeInTheDocument();
    expect(within(overdueIndicator()).getByText("3 clientes")).toBeVisible();
    expect(received.filter(({ url }) => url === overdueUrl)).toHaveLength(1);
  });

  it("omits the comparison when the previous week had no revenue", async () => {
    serveDashboard({
      weekly: (weekStart) =>
        weekStart === null
          ? HttpResponse.json(weekBody(LATEST, 1_000_000, 0))
          : coveredWeeks(weekStart),
    });
    renderDashboard();

    const revenue = await screen.findByRole("region", {
      name: "Faturamento · semana de 30/11 a 06/12",
    });
    expect(await within(revenue).findByText("R$ 10.000,00")).toBeVisible();
    expect(within(revenue).queryByText(/sobre a semana anterior/)).toBeNull();
    expect(within(revenue).queryByText(/%/)).toBeNull();
  });

  it("names both years when the selected week crosses New Year", async () => {
    serveDashboard({
      weekly: (weekStart) =>
        HttpResponse.json(weekBody(weekStart ?? "2026-12-28")),
    });
    renderDashboard();

    expect(
      await screen.findByRole("region", {
        name: "Faturamento · semana de 28/12/2026 a 03/01/2027",
      }),
    ).toBeInTheDocument();
  });

  it("shows an error without amounts for the selected week, and retries", async () => {
    let failing = true;
    serveDashboard({
      weekly: (weekStart) =>
        weekStart === "2026-11-23" && failing
          ? problem(500)
          : coveredWeeks(weekStart),
    });
    renderDashboard();
    await chartReady();
    await userEvent.click(weekBar("23/11"));

    const revenue = await screen.findByRole("region", {
      name: "Faturamento · semana de 23/11 a 29/11",
    });
    expect(
      await within(revenue).findByText("Não foi possível carregar os dados."),
    ).toBeInTheDocument();
    expect(within(revenue).queryByText(/R\$/)).toBeNull();
    expect(
      within(analysisCard()).getByText("Não foi possível carregar os dados."),
    ).toBeInTheDocument();

    failing = false;
    await userEvent.click(
      within(revenue).getByRole("button", { name: "Tentar novamente" }),
    );
    expect(await within(revenue).findByText("R$ 12.000,00")).toBeVisible();
  });

  it.each([
    ["reason open", { reason: "open" }],
    ["no reason", { detail: "not_covered: the week is not covered" }],
    ["another spelling", { reason: "not-covered" }],
  ])("keeps a 400 with %s as an error", async (_label, body) => {
    serveDashboard({ weekly: () => problem(400, body) });
    renderDashboard();

    expect(
      await within(revenueIndicator()).findByText(
        "Não foi possível carregar os dados.",
      ),
    ).toBeInTheDocument();
    expect(
      within(chartRegion()).getByText(
        "Não foi possível carregar o faturamento das semanas.",
      ),
    ).toBeInTheDocument();
  });
});

describe("DashboardPage sales analysis", () => {
  it("shows the selected week's total, change and sellers in the card", async () => {
    serveDashboard();
    renderDashboard();

    const card = within(analysisCard());
    expect(await card.findByText("R$ 10.000,00")).toBeVisible();
    expect(card.getByText("−16,7%")).toBeVisible();
    expect(
      card.getByText("Todos os vendedores · todos os estados"),
    ).toBeVisible();
    expect(
      card.getByText("Semana de 30/11 a 06/12 · contorno = semana anterior"),
    ).toBeVisible();
    const sellers = within(card.getByRole("list", { name: "Por vendedor" }));
    const rows = sellers.getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^Seller B.*R\$\s6\.000,00.*0,0%/),
      expect.stringMatching(/^Seller A.*R\$\s4\.000,00.*−33,3%/),
    ]);
  });

  it("fades the sellers in the card when more sellers wait in the window", async () => {
    serveDashboard({
      weekly: (weekStart) => {
        const body = weekBody(weekStart ?? LATEST);
        return HttpResponse.json({
          ...body,
          bySeller: Array.from({ length: 6 }, (_, index) => ({
            seller: `Seller ${index}`,
            totalCents: 100_000 - index,
            previousTotalCents: 100_000,
          })),
        });
      },
    });
    renderDashboard();

    const sellers = await within(analysisCard()).findByRole("list", {
      name: "Por vendedor",
    });
    expect(within(sellers).getAllByRole("listitem")).toHaveLength(5);
    expect(sellers).toHaveClass("ui-fade-cut");
  });

  it("opens the whole analysis in a window and keeps the last filter alone without the crossing", async () => {
    const received = serveDashboard();
    renderDashboard();
    await within(analysisCard()).findByText("R$ 10.000,00");

    const analysis = await openWindow(analysisCard(), "Análise de vendas");
    expect(analysis.getByText("R$ 10.000,00")).toBeVisible();
    const sellers = analysis.getByRole("list", { name: "Por vendedor" });
    const states = analysis.getByRole("list", { name: "Por estado" });
    expect(
      within(sellers)
        .getAllByRole("listitem")
        .map((row) => row.textContent?.split("R$")[0]),
    ).toEqual(["Seller B", "Seller A"]);
    expect(
      within(states)
        .getAllByRole("listitem")
        .map((row) => row.textContent?.split("R$")[0]),
    ).toEqual(["PE", "PB"]);
    expect(analysis.queryByText("Limpar filtro")).toBeNull();
    const before = received.length;
    const sellerFilter = analysis.getByRole("combobox", { name: "Vendedor" });
    expect(
      within(sellerFilter)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Todos os vendedores", "Seller A", "Seller B"]);

    await userEvent.selectOptions(sellerFilter, "Seller A");
    await userEvent.selectOptions(
      analysis.getByRole("combobox", { name: "Estado" }),
      "PB",
    );

    expect(
      analysis.getByText(
        "O portal não envia o cruzamento entre vendedor e estado.",
      ),
    ).toBeVisible();
    expect(analysis.queryByRole("list", { name: "Por vendedor" })).toBeNull();
    const stateRows = within(
      analysis.getByRole("list", { name: "Por estado" }),
    ).getAllByRole("listitem");
    expect(stateRows).toHaveLength(1);
    expect(stateRows[0]).toHaveTextContent("PB");
    expect(stateRows[0]).toHaveTextContent("R$ 2.500,00");
    expect(received.length).toBe(before);

    await userEvent.click(
      analysis.getByRole("button", { name: "Limpar filtro" }),
    );
    expect(analysis.getByRole("list", { name: "Por vendedor" })).toBeVisible();
    expect(analysis.getAllByRole("listitem")).toHaveLength(4);
  });

  it("narrows sellers and states against each other with the crossing", async () => {
    serveDashboard({
      weekly: (weekStart) => {
        if (weekStart !== null) return coveredWeeks(weekStart);
        return HttpResponse.json({
          ...weekBody(LATEST),
          bySellerAndState: [
            {
              seller: "Seller A",
              state: "PB",
              totalCents: 1_500,
              previousTotalCents: 2_000,
            },
            {
              seller: "Seller B",
              state: "PE",
              totalCents: 6_000,
              previousTotalCents: 6_000,
            },
            {
              seller: "Seller B",
              state: "PB",
              totalCents: 1_000,
              previousTotalCents: 500,
            },
          ],
        });
      },
    });
    renderDashboard();
    await within(analysisCard()).findByText("R$ 10.000,00");
    const analysis = await openWindow(analysisCard(), "Análise de vendas");

    await userEvent.selectOptions(
      analysis.getByRole("combobox", { name: "Vendedor" }),
      "Seller A",
    );

    const states = within(analysis.getByRole("list", { name: "Por estado" }));
    expect(states.getAllByRole("listitem")).toHaveLength(1);
    expect(states.getByText("PB")).toBeVisible();
    expect(
      within(analysis.getByRole("combobox", { name: "Estado" }))
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Todos os estados", "PB"]);

    await userEvent.click(
      analysis.getByRole("button", { name: "Limpar filtro" }),
    );
    expect(
      within(analysis.getByRole("list", { name: "Por estado" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(2);
    expect(
      analysis.queryByRole("button", { name: "Limpar filtro" }),
    ).toBeNull();
  });

  it("says there was no revenue in a week without sellers or states", async () => {
    serveDashboard({
      weekly: (weekStart) =>
        weekStart === null
          ? HttpResponse.json({
              ...weekBody(LATEST, 0, 0),
              bySeller: [],
              byState: [],
            })
          : coveredWeeks(weekStart),
    });
    renderDashboard();

    const card = within(analysisCard());
    expect(await card.findByText("R$ 0,00")).toBeVisible();
    expect(card.getByText("Sem faturamento nesta semana.")).toBeVisible();
    const analysis = await openWindow(analysisCard(), "Análise de vendas");
    expect(analysis.getByText("Sem faturamento nesta semana.")).toBeVisible();
  });

  it("closes with Escape and gives the focus back to Ver tudo", async () => {
    serveDashboard();
    renderDashboard();
    await within(analysisCard()).findByText("R$ 10.000,00");
    const open = within(analysisCard()).getByRole("button", {
      name: "Ver tudo",
    });

    open.focus();
    await userEvent.keyboard("{Enter}");
    expect(
      await screen.findByRole("dialog", { name: "Análise de vendas" }),
    ).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(open).toHaveFocus();
  });
});

describe("DashboardPage overdue details", () => {
  it("shows the start of the list in the card", async () => {
    serveDashboard();
    renderDashboard();

    const card = within(overdueCard());
    expect(
      await card.findByText(
        "3 clientes · R$ 4.700,00 · do maior atraso para o menor",
        { normalizer: (text) => text.replace(/\s+/g, " ") },
      ),
    ).toBeVisible();
    const rows = within(
      card.getByRole("list", { name: "Clientes em atraso" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^Gamma Supplies Ltd.*R\$\s3\.000,00.*44 dias/),
      expect.stringMatching(/^Alpha Electric Ltd.*R\$\s1\.500,00.*20 dias/),
      expect.stringMatching(/^Beta Works Ltd.*R\$\s200,00.*1 dia$/),
    ]);
  });

  it("lists every portfolio in the window with the four columns and a seller filter", async () => {
    serveDashboard();
    renderDashboard();
    await within(overdueCard()).findByText(/^3 clientes/);

    const details = await openWindow(overdueCard(), "Clientes em atraso");
    const table = details.getByRole("table", { name: "Clientes em atraso" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Cliente", "Vendedor", "Vencido", "Maior atraso", "Títulos"]);
    const names = () =>
      within(table)
        .getAllByRole("row")
        .slice(1)
        .map((row) => within(row).getAllByRole("cell")[0].textContent);
    expect(names()).toEqual([
      "Gamma Supplies Ltd",
      "Alpha Electric Ltd",
      "Beta Works Ltd",
    ]);
    const filter = details.getByRole("combobox", { name: "Vendedor" });
    expect(
      within(filter)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Todas as carteiras", "Seller A", "Seller B"]);

    await userEvent.selectOptions(filter, "Seller B");
    expect(names()).toEqual(["Gamma Supplies Ltd", "Beta Works Ltd"]);
    await userEvent.selectOptions(filter, "Todas as carteiras");
    expect(names()).toHaveLength(3);
  });

  it("expands and collapses a customer's receivables with the keyboard", async () => {
    serveDashboard();
    renderDashboard();
    await within(overdueCard()).findByText(/^3 clientes/);
    const details = await openWindow(overdueCard(), "Clientes em atraso");

    const button = details.getByRole("button", {
      name: "Ver títulos de Alpha Electric Ltd",
    });
    expect(button).toHaveAttribute("aria-expanded", "false");
    button.focus();
    await userEvent.keyboard("{Enter}");

    expect(button).toHaveAttribute("aria-expanded", "true");
    const list = details.getByRole("list", {
      name: "Títulos vencidos de Alpha Electric Ltd",
    });
    expect(list).toHaveTextContent("Título 81");
    expect(list).toHaveTextContent("R$ 1.000,00");
    expect(list).toHaveTextContent("Venceu em 17/11/2026");
    expect(list).toHaveTextContent("há 20 dias");
    await userEvent.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(
      details.queryByRole("list", {
        name: "Títulos vencidos de Alpha Electric Ltd",
      }),
    ).toBeNull();
  });

  it("fades the card's list where it is cut, and only then", async () => {
    serveDashboard({
      overdueBody: {
        asOf: "2026-12-07",
        customers: Array.from({ length: 6 }, (_, index) =>
          customer(`C-${index}`, `Company ${index}`, "Seller A", [
            {
              number: 100 + index,
              amountCents: 10_000,
              daysOverdue: 9 - index,
            },
          ]),
        ),
      },
    });
    renderDashboard();
    await within(overdueCard()).findByText(/^6 clientes/);
    const list = within(overdueCard()).getByRole("list", {
      name: "Clientes em atraso",
    });
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(list).toHaveClass("ui-fade-cut");
  });

  it("does not fade a card's list that shows every row", async () => {
    serveDashboard();
    renderDashboard();
    const list = await within(overdueCard()).findByRole("list", {
      name: "Clientes em atraso",
    });
    expect(list).not.toHaveClass("ui-fade-cut");
    const sellers = await within(analysisCard()).findByRole("list", {
      name: "Por vendedor",
    });
    expect(sellers).not.toHaveClass("ui-fade-cut");
  });

  it("starts a long list with eight customers", async () => {
    serveDashboard({
      overdueBody: {
        asOf: "2026-12-07",
        customers: Array.from({ length: 10 }, (_, index) =>
          customer(`C-${index}`, `Company ${index}`, "Seller A", [
            {
              number: 100 + index,
              amountCents: 10_000,
              daysOverdue: 50 - index,
            },
          ]),
        ),
      },
    });
    renderDashboard();
    await within(overdueCard()).findByText(/^10 clientes/);
    const details = await openWindow(overdueCard(), "Clientes em atraso");
    const table = details.getByRole("table", { name: "Clientes em atraso" });

    expect(within(table).getAllByRole("row")).toHaveLength(9);
    await userEvent.click(
      details.getByRole("button", { name: "Ver todos os 10" }),
    );
    expect(within(table).getAllByRole("row")).toHaveLength(11);
    expect(details.queryByRole("button", { name: /^Ver todos/ })).toBeNull();
  });

  it("returns to every portfolio when the chosen seller leaves the list on refresh", async () => {
    let body: JsonBodyType = overdue;
    serveDashboard();
    server.use(http.get(overdueUrl, () => HttpResponse.json(body)));
    const { queryClient } = renderDashboard();
    await within(overdueCard()).findByText(/^3 clientes/);
    const details = await openWindow(overdueCard(), "Clientes em atraso");
    await userEvent.selectOptions(
      details.getByRole("combobox", { name: "Vendedor" }),
      "Seller A",
    );

    body = {
      ...overdue,
      customers: overdue.customers.filter((c) => c.seller !== "Seller A"),
    };
    await queryClient.refetchQueries({
      queryKey: ["sales-dashboard", "api", "overdue-customers"],
    });

    const filter = details.getByRole("combobox", { name: "Vendedor" });
    await waitFor(() => expect(filter).toHaveValue(""));
    const table = details.getByRole("table", { name: "Clientes em atraso" });
    expect(within(table).getAllByRole("row")).toHaveLength(3);

    body = overdue;
    await queryClient.refetchQueries({
      queryKey: ["sales-dashboard", "api", "overdue-customers"],
    });
    await waitFor(() =>
      expect(within(table).getAllByRole("row")).toHaveLength(4),
    );
    expect(filter).toHaveValue("");
  });

  it("opens the list from Ver lista and returns the focus there on Fechar", async () => {
    serveDashboard();
    renderDashboard();
    const open = await within(overdueIndicator()).findByRole("button", {
      name: "Ver lista",
    });

    await userEvent.click(open);
    const dialog = await screen.findByRole("dialog", {
      name: "Clientes em atraso",
    });
    expect(
      within(dialog).getByRole("table", { name: "Clientes em atraso" }),
    ).toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Fechar" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(open).toHaveFocus();
  });

  it("says no customer is overdue and offers no list", async () => {
    serveDashboard({ overdueBody: { asOf: "2026-12-07", customers: [] } });
    renderDashboard();

    expect(
      await within(overdueCard()).findByText("Nenhum cliente em atraso."),
    ).toBeVisible();
    expect(
      within(overdueCard()).queryByRole("button", { name: "Ver tudo" }),
    ).toBeNull();
    expect(within(overdueIndicator()).getByText("0 clientes")).toBeVisible();
    expect(
      within(overdueIndicator()).queryByRole("button", { name: "Ver lista" }),
    ).toBeNull();
  });

  it("keeps the weekly figures when only the overdue list breaks the contract", async () => {
    const [first, ...rest] = overdue.customers;
    serveDashboard({
      overdueBody: {
        ...overdue,
        customers: [{ ...first, overdueCents: "300000" }, ...rest],
      },
    });
    renderDashboard();

    expect(
      await within(revenueIndicator()).findByText("R$ 10.000,00"),
    ).toBeVisible();
    for (const area of [overdueIndicator(), overdueCard()]) {
      expect(
        await within(area).findByText("Não foi possível carregar os dados."),
      ).toBeInTheDocument();
      expect(
        within(area).getByRole("button", { name: "Tentar novamente" }),
      ).toBeInTheDocument();
      expect(within(area).queryByText(/Gamma/)).toBeNull();
    }
  });
});

describe("DashboardPage session", () => {
  it("hides figures already on screen when a later request is rejected with 401", async () => {
    serveDashboard();
    const { queryClient } = renderDashboard();
    await chartReady();
    expect(
      await within(revenueIndicator()).findByText("R$ 10.000,00"),
    ).toBeVisible();
    await within(region("Evolução mensal")).findByRole("img", {
      name: /faturamento mensal/i,
    });

    server.use(
      http.get(weeklyUrl, () => problem(401)),
      http.get(overdueUrl, () => problem(401)),
      http.get(monthlyUrl, () => problem(401)),
    );
    await queryClient.refetchQueries();

    await waitFor(() =>
      expect(
        within(chartRegion()).getByText(
          "Não foi possível carregar o faturamento das semanas.",
        ),
      ).toBeInTheDocument(),
    );
    // No amount loaded before stays anywhere: chart, indicators or details.
    expect(document.body).not.toHaveTextContent(/R\$/);
    expect(document.body).not.toHaveTextContent(/Seller [AB]/);
    expect(document.body).not.toHaveTextContent(/Gamma/);
  });
});

describe("DashboardPage in example mode", () => {
  it("shows labelled sample figures without any request", async () => {
    mode.source = "example";
    const requests: string[] = [];
    const record = ({ request }: { request: Request }) => {
      requests.push(request.url);
    };
    server.events.on("request:start", record);
    try {
      renderDashboard();

      expect(await screen.findByText(notice)).toBeInTheDocument();
      await chartReady();
      expect(weekBars()).toHaveLength(13);
      expect(
        within(chartRegion()).getByText(/^Faixa normal/),
      ).toBeInTheDocument();
      expect(
        await within(analysisCard()).findByText(/Lívia Prado/),
      ).toBeInTheDocument();
      expect(
        await within(overdueCard()).findByText("Elétrica Exemplo Ltda"),
      ).toBeInTheDocument();
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", record);
    }
  });

  it("stops at the first sample week one window back", async () => {
    mode.source = "example";
    renderDashboard();
    await chartReady();
    const older = within(chartRegion()).getByRole("button", {
      name: "Semanas anteriores",
    });
    expect(older).not.toHaveAttribute("aria-disabled");

    await userEvent.click(older);

    await waitFor(() => expect(weekBars()).toHaveLength(1));
    expect(weekBars()[0]).toHaveAttribute("aria-pressed", "true");
    expect(within(chartRegion()).queryByText(/^Faixa normal/)).toBeNull();
    expect(older).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(notice)).toBeInTheDocument();
  });
});

function serveMonthly(body: JsonBodyType = monthlySeries) {
  return serveMonthlyResponse(() => HttpResponse.json(body));
}

function serveMonthlyResponse(answer: () => Response | Promise<Response>) {
  serveDashboard();
  const requests: Received[] = [];
  server.use(
    http.get(monthlyUrl, ({ request }) => {
      requests.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return answer();
    }),
  );
  return requests;
}

/** The monthly section, which loads with the page. */
async function openMonthlyTab() {
  return within(await screen.findByRole("region", { name: "Evolução mensal" }));
}

function revenueBar(chart: HTMLElement, month: string, series: string) {
  return chart.querySelector(
    `rect[data-month="${month}"][data-series="${series}"]`,
  );
}

describe("DashboardPage monthly series", () => {
  it("loads with the page and announces the partial month", async () => {
    const held = holdResponse();
    const requests = serveMonthlyResponse(async () => {
      await held.pending;
      return HttpResponse.json(monthlySeries);
    });
    renderDashboard();

    try {
      const content = await openMonthlyTab();
      expect(content.getByRole("status")).toHaveTextContent("Carregando…");
      expect(content.queryByRole("img")).not.toBeInTheDocument();
      await waitFor(() =>
        expect(requests).toEqual([
          { url: monthlyUrl, authorization: "Bearer manager-token" },
        ]),
      );

      held.release();
      const chart = await content.findByRole("img", {
        name: /faturamento mensal/i,
      });
      const months = content.getAllByRole("button", { pressed: false });
      expect(months).toHaveLength(24);
      expect(months[0]).toHaveAccessibleName(/jan\/2025/);
      expect(months.at(-1)).toHaveAccessibleName(/dez\/2026.*parcial/i);
      expect(
        content
          .getAllByText("parcial")
          .some((label) => !label.closest("table")),
      ).toBe(true);
      expect(content.getByText("Faturamento do mês")).toBeVisible();
      expect(
        content
          .getAllByText("Mesmo mês do ano anterior")
          .some((label) => !label.closest("table")),
      ).toBe(true);
      expect(
        within(months[0]).getByText("2025", { exact: true }),
      ).toBeInTheDocument();
      expect(
        within(months[12]).getByText("2026", { exact: true }),
      ).toBeInTheDocument();
      expect(
        content.getByText("Escolha um mês para ver o detalhe."),
      ).toBeVisible();
      expect(chart.querySelector("button, [tabindex], a[href]")).toBeNull();
      const partialBar = revenueBar(chart, "2026-12", "current");
      const completeBar = revenueBar(chart, "2026-11", "current");
      expect(partialBar).toBeInTheDocument();
      expect(completeBar).toBeInTheDocument();
      expect(partialBar?.getAttribute("class")).not.toBe(
        completeBar?.getAttribute("class"),
      );
      expect(screen.queryByText(notice)).not.toBeInTheDocument();
    } finally {
      held.release();
    }
  });

  it("draws both values at a shared scale and includes them in the equivalent table", async () => {
    serveMonthly();
    renderDashboard();
    const panel = await openMonthlyTab();
    const chart = await panel.findByRole("img", {
      name: /faturamento mensal/i,
    });
    const current = revenueBar(chart, "2026-03", "current");
    const previous = revenueBar(chart, "2026-03", "previous");
    expect(current).toBeInTheDocument();
    expect(previous).toBeInTheDocument();
    expect(Number(previous?.getAttribute("height"))).toBeGreaterThan(0);
    expect(Number(current?.getAttribute("height"))).toBeCloseTo(
      2 * Number(previous?.getAttribute("height")),
    );
    expect(current?.getAttribute("x")).not.toBe(previous?.getAttribute("x"));

    const table = within(
      panel.getByRole("table", { name: /faturamento mensal/i }),
    );
    expect(table.getAllByRole("row")).toHaveLength(25);
    const row = within(table.getByRole("row", { name: /mar\/2026/ }));
    expect(row.getByText("R$ 200.000,00")).toBeInTheDocument();
    expect(row.getByText("R$ 100.000,00")).toBeInTheDocument();
    expect(
      table.getByRole("columnheader", { name: "Situação" }),
    ).toBeInTheDocument();
  });

  it("distinguishes missing coverage from zero and ignores an uncovered selection", async () => {
    serveMonthly({
      ...monthlySeries,
      coverageStart: "2025-02-12",
      months: monthlySeries.months.map((entry) => {
        switch (entry.month) {
          case "2025-01":
            return { ...entry, totalCents: null };
          case "2025-02":
            return { ...entry, totalCents: 0 };
          case "2026-01":
            return { ...entry, previousYearCents: null };
          case "2026-02":
            return { ...entry, previousYearCents: 0 };
          default:
            return entry;
        }
      }),
    });
    const detailRequests: string[] = [];
    server.use(
      http.get(`${monthlyUrl}/:month`, ({ request }) => {
        detailRequests.push(request.url);
        return HttpResponse.json({}, { status: 400 });
      }),
    );
    renderDashboard();
    const panel = await openMonthlyTab();
    const chart = await panel.findByRole("img", {
      name: /faturamento mensal/i,
    });

    expect(
      panel.queryByRole("button", { name: /jan\/2025.*sem dados/i }),
    ).not.toBeInTheDocument();
    expect(panel.getByText("jan/2025 · sem dados")).toBeVisible();
    const coveredZero = panel.getByRole("button", {
      name: /fev\/2025.*R\$\s0,00/,
    });
    expect(within(coveredZero).getByText("R$ 0,00")).toBeVisible();
    expect(revenueBar(chart, "2025-01", "current")).toBeNull();
    expect(revenueBar(chart, "2025-02", "previous")).toBeNull();
    const table = within(
      panel.getByRole("table", { name: /faturamento mensal/i }),
    );
    expect(
      table.getByRole("row", { name: /jan\/2025.*sem dados/i }),
    ).not.toHaveTextContent("R$ 0,00");
    expect(
      table.getByRole("row", { name: /fev\/2025.*R\$\s0,00/ }),
    ).toBeInTheDocument();
    expect(panel.getByText("Dados a partir de 12/02/2025")).toBeVisible();

    expect(panel.getByText("Escolha um mês para ver o detalhe.")).toBeVisible();
    expect(detailRequests).toEqual([]);
  });

  it.each(["all zero", "negative reversal"])(
    "renders finite bar dimensions for a series with %s",
    async (values) => {
      const reversal = values === "negative reversal";
      serveMonthly({
        ...monthlySeries,
        months: monthlySeries.months.map((entry) => ({
          ...entry,
          totalCents: reversal && entry.month === "2026-03" ? -10_000_000 : 0,
          previousYearCents: entry.previousYearCents === null ? null : 0,
        })),
      });
      renderDashboard();
      const panel = await openMonthlyTab();
      const chart = await panel.findByRole("img", {
        name: /faturamento mensal/i,
      });
      expect(chart.outerHTML).not.toMatch(/NaN|Infinity/);
      for (const bar of chart.querySelectorAll("rect[data-series]")) {
        const height = bar.getAttribute("height");
        const width = bar.getAttribute("width");
        expect(height).not.toBeNull();
        expect(width).not.toBeNull();
        expect(Number(height)).toBeGreaterThanOrEqual(0);
        expect(Number(width)).toBeGreaterThanOrEqual(0);
      }
      if (reversal) {
        const bar = revenueBar(chart, "2026-03", "current");
        const baseline = chart.querySelector("[data-zero-baseline]");
        expect(bar).toBeInTheDocument();
        expect(baseline).toBeInTheDocument();
        expect(Number(bar?.getAttribute("y"))).toBeCloseTo(
          Number(baseline?.getAttribute("y1")),
        );
        expect(Number(bar?.getAttribute("height"))).toBeGreaterThan(0);
        expect(
          panel.getByRole("button", { name: /mar\/2026.*−R\$\s100\.000,00/ }),
        ).toBeInTheDocument();
      } else {
        expect(
          panel.getAllByRole("button", { name: /R\$\s0,00/ }),
        ).toHaveLength(24);
      }
    },
  );

  it.each([
    [
      12,
      "12 títulos da planilha ficaram pendentes; meses antigos podem estar abaixo do real",
    ],
    [
      1,
      "1 título da planilha ficou pendente; meses antigos podem estar abaixo do real",
    ],
    [0, null],
    [null, null],
  ])(
    "reflects a pending-history count of %s",
    async (historyPending, message) => {
      serveMonthly({ ...monthlySeries, historyPending });
      renderDashboard();
      const panel = await openMonthlyTab();
      const chart = await panel.findByRole("img", {
        name: /faturamento mensal/i,
      });

      expect(panel.queryByText(/^Dados a partir de/)).not.toBeInTheDocument();
      if (message) {
        const warning = panel.getByText(message);
        expect(warning).toBeVisible();
        expect(
          warning.compareDocumentPosition(chart) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      } else {
        expect(
          panel.queryByText(/da planilha ficou|da planilha ficaram/),
        ).not.toBeInTheDocument();
      }
    },
  );

  it.each([
    ["server error", () => HttpResponse.json({}, { status: 500 })],
    ["network failure", () => HttpResponse.error()],
    ["forbidden response", () => HttpResponse.json({}, { status: 403 })],
  ])("isolates a %s and recovers after retry", async (_name, failure) => {
    let answer = failure;
    const requests = serveMonthlyResponse(() => answer());
    renderDashboard();
    let panel = await openMonthlyTab();
    expect(await panel.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar a evolução mensal",
    );
    expect(panel.queryByRole("img")).not.toBeInTheDocument();
    expect(panel.queryByText(/R\$/)).not.toBeInTheDocument();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();

    // The rest of the page keeps its figures.
    expect(
      await within(
        screen.getByRole("region", { name: "Faturamento semana a semana" }),
      ).findByRole("group", { name: "Semanas do gráfico" }),
    ).toBeInTheDocument();
    panel = await openMonthlyTab();
    const retry = await panel.findByRole("button", { name: "Tentar de novo" });
    const requestsBeforeRetry = requests.length;
    answer = () => HttpResponse.json(monthlySeries);
    await userEvent.click(retry);

    expect(
      await panel.findByRole("img", { name: /faturamento mensal/i }),
    ).toBeInTheDocument();
    expect(requests).toHaveLength(requestsBeforeRetry + 1);
    expect(panel.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    [
      "string cents",
      {
        months: [
          { ...monthlySeries.months[0], totalCents: "1000" },
          ...monthlySeries.months.slice(1),
        ],
      },
    ],
    [
      "invalid month",
      {
        months: [
          { ...monthlySeries.months[0], month: "2025-13" },
          ...monthlySeries.months.slice(1),
        ],
      },
    ],
    [
      "wrong order",
      {
        months: [
          monthlySeries.months[1],
          monthlySeries.months[0],
          ...monthlySeries.months.slice(2),
        ],
      },
    ],
    [
      "missing comparison",
      {
        months: [
          { month: "2025-01", totalCents: 100_000 },
          ...monthlySeries.months.slice(1),
        ],
      },
    ],
    ["a missing first month", { months: monthlySeries.months.slice(1) }],
    [
      "an internal calendar gap",
      {
        months: monthlySeries.months.filter(({ month }) => month !== "2025-12"),
      },
    ],
    ["a closed current month", { currentMonthPartial: false }],
    ["coverage before January 2025", { coverageStart: "2024-12-31" }],
    ["a total before coverage", { coverageStart: "2025-02-12" }],
    [
      "a missing covered total",
      {
        months: [
          ...monthlySeries.months.slice(0, -1),
          { ...monthlySeries.months.at(-1), totalCents: null },
        ],
      },
    ],
    [
      "an inconsistent prior-year total",
      {
        months: monthlySeries.months.map((entry) =>
          entry.month === "2026-01"
            ? { ...entry, previousYearCents: 0 }
            : entry,
        ),
      },
    ],
  ])(
    "rejects an API series with %s before drawing it",
    async (_name, changes) => {
      serveMonthly({ ...monthlySeries, ...changes });
      renderDashboard();
      const panel = await openMonthlyTab();

      expect(await panel.findByRole("alert")).toHaveTextContent(
        "Não foi possível carregar a evolução mensal",
      );
      expect(
        panel.getByRole("button", { name: "Tentar de novo" }),
      ).toBeVisible();
      expect(panel.queryByRole("img")).not.toBeInTheDocument();
      expect(panel.queryByRole("table")).not.toBeInTheDocument();
      expect(panel.queryByText(/R\$/)).not.toBeInTheDocument();
      expect(screen.queryByText(notice)).not.toBeInTheDocument();
    },
  );

  it("labels the monthly sample series and makes no HTTP request", async () => {
    mode.source = "example";
    const requests: string[] = [];
    const record = ({ request }: { request: Request }) => {
      requests.push(request.url);
    };
    server.events.on("request:start", record);
    try {
      renderDashboard();
      const panel = await openMonthlyTab();

      expect(
        await panel.findByRole("img", { name: /faturamento mensal/i }),
      ).toBeInTheDocument();
      expect(screen.getByText(notice)).toBeVisible();
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", record);
    }
  });
});

const marchDetail: MonthDetail = {
  month: "2026-03",
  totalCents: 39_815_000,
  bySeller: [
    { seller: "Seller Z", totalCents: 15_000_000 },
    { seller: "Seller A", totalCents: 9_000_000 },
    { seller: "Seller Reversal", totalCents: -1_250 },
  ],
  byCategory: [
    { category: "Cabos", totalCents: 9_000_000 },
    { category: "Disjuntores", totalCents: 5_000_000 },
  ],
};

function serveMonthDetails(
  answer: (month: string) => Response | Promise<Response> = (month) =>
    HttpResponse.json({ ...marchDetail, month }),
) {
  const requests: string[] = [];
  server.use(
    http.get(`${monthlyUrl}/:month`, ({ params }) => {
      const month = String(params.month);
      requests.push(month);
      return answer(month);
    }),
  );
  return requests;
}

type MonthlyPanel = Awaited<ReturnType<typeof openMonthlyTab>>;

function monthButton(panel: MonthlyPanel, month: string) {
  const months = panel.getByRole("group", { name: "Meses do gráfico" });
  return within(months).getByRole("button", { name: new RegExp(`^${month},`) });
}

async function selectMonth(panel: MonthlyPanel, month: string) {
  await panel.findByRole("group", { name: "Meses do gráfico" });
  await userEvent.click(monthButton(panel, month));
}

describe("DashboardPage monthly detail", () => {
  it("selects a month by keyboard and announces the API total and ordered breakdowns", async () => {
    serveMonthly();
    const requests = serveMonthDetails();
    renderDashboard();
    const user = userEvent.setup();
    const panel = await openMonthlyTab();
    const months = await panel.findByRole("group", {
      name: "Meses do gráfico",
    });
    const december = monthButton(panel, "dez/2026");
    const january = monthButton(panel, "jan/2025");
    const november = monthButton(panel, "nov/2026");
    const march = monthButton(panel, "mar/2026");
    expect(
      within(months)
        .getAllByRole("button")
        .filter((button) => button.tabIndex === 0),
    ).toEqual([december]);

    // The months are one keyboard stop, on the newest month.
    december.focus();
    await user.tab({ shift: true });
    expect(december).not.toHaveFocus();
    await user.tab();
    expect(december).toHaveFocus();
    await user.keyboard("{Home}");
    expect(january).toHaveFocus();
    await user.keyboard("{End}{ArrowLeft}");
    expect(november).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(december).toHaveFocus();
    await user.keyboard("{ArrowLeft}".repeat(9));
    expect(march).toHaveFocus();
    expect(
      within(months)
        .getAllByRole("button")
        .filter((button) => button.tabIndex === 0),
    ).toEqual([march]);
    expect(requests).toEqual([]);
    await user.keyboard("{Enter}");

    const heading = await panel.findByRole("heading", {
      name: /^mar\/2026: R\$\s398\.150,00$/,
    });
    expect(heading.closest('[aria-live="polite"]')).toBeInTheDocument();
    expect(
      panel.getByText(/Mesmo mês do ano anterior: R\$\s100\.000,00/),
    ).toBeVisible();
    const sellers = within(
      panel.getByRole("region", { name: "Por vendedor" }),
    ).getAllByRole("listitem");
    expect(sellers.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Seller Z"),
      expect.stringContaining("Seller A"),
      expect.stringContaining("Seller Reversal"),
    ]);
    expect(sellers[2]).toHaveTextContent(/−R\$\s12,50/);
    expect(
      sellers[2].querySelector(
        '[aria-hidden="true"] [style], [aria-hidden="true"][style]',
      ),
    ).toHaveStyle({
      width: "0%",
    });
    const categories = within(
      panel.getByRole("region", { name: "Por categoria de produto" }),
    ).getAllByRole("listitem");
    expect(categories.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Cabos"),
      expect.stringContaining("Disjuntores"),
    ]);
    expect(march).toHaveFocus();
    expect(march).toHaveAttribute("aria-pressed", "true");
    expect(requests).toEqual(["2026-03"]);
  });

  it("selects by month button, chart bar, and Space and labels the partial detail", async () => {
    serveMonthly();
    const requests = serveMonthDetails();
    renderDashboard();
    const panel = await openMonthlyTab();
    await selectMonth(panel, "fev/2026");
    expect(
      await panel.findByRole("heading", { name: /^fev\/2026:/ }),
    ).toBeVisible();

    const bar = revenueBar(
      panel.getByRole("img", { name: /faturamento mensal/i }),
      "2026-03",
      "current",
    );
    expect(bar).toBeInTheDocument();
    if (bar === null) throw new Error("Expected a covered month to have a bar");
    await userEvent.click(bar);
    expect(
      await panel.findByRole("heading", { name: /^mar\/2026:/ }),
    ).toBeVisible();
    expect(monthButton(panel, "mar/2026")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const december = monthButton(panel, "dez/2026");
    december.focus();
    await userEvent.keyboard(" ");
    const heading = await panel.findByRole("heading", { name: /^dez\/2026:/ });
    expect(heading.closest('[aria-live="polite"]')).toHaveTextContent(
      "parcial",
    );
    expect(december).toHaveFocus();
    expect(requests).toEqual(["2026-02", "2026-03", "2026-12"]);
  });

  it("distinguishes an unavailable category list from an empty breakdown", async () => {
    serveMonthly();
    serveMonthDetails((month) =>
      HttpResponse.json(
        month === "2026-11"
          ? { ...marchDetail, month, byCategory: null }
          : { month, totalCents: 0, bySeller: [], byCategory: [] },
      ),
    );
    renderDashboard();
    const panel = await openMonthlyTab();
    await selectMonth(panel, "nov/2026");
    expect(
      await panel.findByText(
        "Categoria disponível só até set/2026: os itens dos pedidos do ERP ainda não são copiados",
      ),
    ).toBeVisible();
    const category = () =>
      within(panel.getByRole("region", { name: "Por categoria de produto" }));
    expect(category().queryByRole("list")).not.toBeInTheDocument();

    await selectMonth(panel, "jan/2025");
    const heading = await panel.findByRole("heading", {
      name: /^jan\/2025: R\$\s0,00$/,
    });
    expect(heading.closest('[aria-live="polite"]')).not.toHaveTextContent(
      "Mesmo mês do ano anterior",
    );
    expect(category().getByText("Sem faturamento neste mês.")).toBeVisible();
    expect(
      within(panel.getByRole("region", { name: "Por vendedor" })).getByText(
        "Sem faturamento neste mês.",
      ),
    ).toBeVisible();
  });

  it("keeps the newer selection when a delayed response arrives", async () => {
    serveMonthly();
    const slow = holdResponse();
    const requests = serveMonthDetails(async (month) => {
      if (month === "2026-02") await slow.pending;
      return HttpResponse.json({ ...marchDetail, month });
    });
    const { queryClient } = renderDashboard();
    let panel = await openMonthlyTab();

    try {
      await selectMonth(panel, "fev/2026");
      expect(await panel.findByRole("status")).toHaveTextContent("Carregando…");
      await waitFor(() => expect(requests).toEqual(["2026-02"]));
      expect(
        panel.queryByRole("heading", { name: /^fev\/2026:/ }),
      ).not.toBeInTheDocument();
      expect(
        panel.getByRole("img", { name: /faturamento mensal/i }),
      ).toBeVisible();

      await selectMonth(panel, "mar/2026");
      expect(
        await panel.findByRole("heading", { name: /^mar\/2026:/ }),
      ).toBeVisible();
      slow.release();
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(
        panel.queryByRole("heading", { name: /^fev\/2026:/ }),
      ).not.toBeInTheDocument();
      expect(
        panel.getAllByRole("heading", { name: /^mar\/2026:/ }),
      ).toHaveLength(1);

      panel = await openMonthlyTab();
      expect(
        await panel.findByRole("heading", { name: /^mar\/2026:/ }),
      ).toBeVisible();
      expect(monthButton(panel, "mar/2026")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await selectMonth(panel, "mar/2026");
      expect(
        panel.getAllByRole("heading", { name: /^mar\/2026:/ }),
      ).toHaveLength(1);
    } finally {
      slow.release();
    }
  });

  it.each([
    [500, { status: 500 }],
    [403, { status: 403 }],
    [400, { reason: "open", detail: "The requested month is not covered." }],
  ])(
    "keeps the chart and retries a detail error with status %s",
    async (status, body) => {
      serveMonthly();
      let fail = true;
      const requests = serveMonthDetails(() =>
        fail
          ? HttpResponse.json(body, { status })
          : HttpResponse.json(marchDetail),
      );
      renderDashboard();
      const panel = await openMonthlyTab();
      await selectMonth(panel, "mar/2026");

      expect(await panel.findByRole("alert")).toHaveTextContent(
        "Não foi possível carregar o detalhe do mês",
      );
      expect(
        panel.getByRole("img", { name: /faturamento mensal/i }),
      ).toBeVisible();
      expect(
        panel.queryByRole("heading", { name: /^mar\/2026:/ }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(notice)).not.toBeInTheDocument();
      expect(requests).toHaveLength(2);
      const restored = await openMonthlyTab();
      const retry = await restored.findByRole("button", {
        name: "Tentar de novo",
      });
      const requestsBeforeRetry = requests.length;
      fail = false;
      await userEvent.click(retry);

      expect(
        await restored.findByRole("heading", { name: /^mar\/2026:/ }),
      ).toBeVisible();
      expect(requests).toHaveLength(requestsBeforeRetry + 1);
    },
  );

  it("requests a month refused as not covered just once and omits the retry action", async () => {
    serveMonthly();
    const requests = serveMonthDetails(() =>
      HttpResponse.json({ reason: "not_covered" }, { status: 400 }),
    );
    renderDashboard();
    const panel = await openMonthlyTab();
    await selectMonth(panel, "mar/2026");

    expect(await panel.findByText("Sem dados para este mês")).toBeVisible();
    expect(
      panel.getByRole("img", { name: /faturamento mensal/i }),
    ).toBeVisible();
    expect(
      panel.queryByRole("button", { name: "Tentar de novo" }),
    ).not.toBeInTheDocument();
    expect(
      panel.queryByRole("heading", { name: /^mar\/2026:/ }),
    ).not.toBeInTheDocument();
    expect(requests).toEqual(["2026-03"]);
  });

  it.each([
    ["invalid cents", { ...marchDetail, totalCents: "39815000" }],
    ["another month", { ...marchDetail, month: "2026-04" }],
  ])("hides values in a detail response with %s", async (_case, body) => {
    serveMonthly();
    serveMonthDetails(() => HttpResponse.json(body));
    renderDashboard();
    const panel = await openMonthlyTab();
    await selectMonth(panel, "mar/2026");

    expect(await panel.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar o detalhe do mês",
    );
    expect(panel.queryByText("Seller Z")).not.toBeInTheDocument();
    expect(panel.queryByText("R$ 398.150,00")).not.toBeInTheDocument();
    expect(
      panel.getByRole("img", { name: /faturamento mensal/i }),
    ).toBeVisible();
  });

  it.each(["series", "detail"])(
    "keeps private %s error content out of the interface and console",
    async (target) => {
      const sentinel = "private-monthly-error-body";
      const privateFailure = () =>
        HttpResponse.json(
          {
            title: sentinel,
            detail: sentinel,
            message: sentinel,
            extra: sentinel,
          },
          { status: 500 },
        );
      let failSeries = false;
      serveMonthlyResponse(() =>
        failSeries ? privateFailure() : HttpResponse.json(monthlySeries),
      );
      serveMonthDetails(privateFailure);
      const { queryClient } = renderDashboard();
      // Observe every public console method and inspect objects and Error causes.
      const methods = Object.keys(console).filter(
        (key) => key !== "Console" && !key.startsWith("_"),
      ) as (keyof Console)[];
      const logs = methods
        .filter((method) => typeof console[method] === "function")
        .map((method) =>
          vi.spyOn(console, method).mockImplementation(() => undefined),
        );
      try {
        const panel = await openMonthlyTab();
        if (target === "series") {
          expect(
            await panel.findByRole("img", { name: /faturamento mensal/i }),
          ).toBeVisible();
          failSeries = true;
          await queryClient.refetchQueries({
            queryKey: ["sales-dashboard", "api", "monthly-revenue"],
          });
        } else {
          await selectMonth(panel, "mar/2026");
        }

        const error = await screen.findByRole("alert");
        expect(error).toHaveTextContent(
          target === "series"
            ? "Não foi possível carregar a evolução mensal"
            : "Não foi possível carregar o detalhe do mês",
        );
        expect(document.body).not.toHaveTextContent(sentinel);
        for (const log of logs)
          expect(inspect(log.mock.calls, { depth: null })).not.toContain(
            sentinel,
          );
      } finally {
        logs.forEach((log) => log.mockRestore());
      }
    },
  );

  it("labels sample detail and makes no HTTP request", async () => {
    mode.source = "example";
    const requests: string[] = [];
    const record = ({ request }: { request: Request }) =>
      requests.push(request.url);
    server.events.on("request:start", record);
    try {
      renderDashboard();
      const panel = await openMonthlyTab();
      await selectMonth(panel, "jan/2025");

      expect(
        await panel.findByRole("heading", { name: /^jan\/2025:/ }),
      ).toBeVisible();
      expect(screen.getByText(notice)).toBeVisible();
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", record);
    }
  });
});
