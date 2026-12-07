import { inspect } from "node:util";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  MonthDetail,
  MonthlyRevenue,
} from "@/features/sales-dashboard/types/sales-dashboard";
import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { DashboardPage } from "./dashboard-page";

const mode = vi.hoisted(() => ({ source: "api" as "api" | "example" }));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_SALES_DASHBOARD_SOURCE() {
        return mode.source;
      },
    },
  };
});

const apiOrigin = "http://localhost:3001";
const weeklyUrl = `${apiOrigin}/api/v1/sales-dashboard/weekly-revenue`;
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;
const monthlyUrl = `${apiOrigin}/api/v1/sales-dashboard/monthly-revenue`;
const notice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

function week(
  start: string,
  end: string,
  previous: [string, string],
  totalCents: number,
  previousTotalCents: number,
) {
  return {
    week: { start, end },
    previousWeek: { start: previous[0], end: previous[1] },
    totalCents,
    previousTotalCents,
    bySeller: [
      {
        seller: "Seller B",
        totalCents: totalCents - 8_450_000,
        previousTotalCents: 0,
      },
      { seller: "Seller A", totalCents: 8_450_000, previousTotalCents: 0 },
    ],
    byState: [
      {
        state: "PE",
        totalCents: totalCents - 6_450_000,
        previousTotalCents: 0,
      },
      { state: "PB", totalCents: 6_450_000, previousTotalCents: 0 },
    ],
  };
}

const weeks: Record<string, ReturnType<typeof week>> = {
  latest: week(
    "2026-11-23",
    "2026-11-29",
    ["2026-11-16", "2026-11-22"],
    18_450_000,
    16_120_000,
  ),
  "2026-11-16": week(
    "2026-11-16",
    "2026-11-22",
    ["2026-11-09", "2026-11-15"],
    16_120_000,
    15_000_000,
  ),
  "2026-11-09": week(
    "2026-11-09",
    "2026-11-15",
    ["2026-11-02", "2026-11-08"],
    15_000_000,
    14_000_000,
  ),
};

const overdue = {
  asOf: "2026-11-29",
  customers: [
    {
      customerCode: "C-3",
      companyName: "Gamma Supplies Ltd",
      seller: "Seller B",
      state: "PE",
      overdueCents: 300_000,
      maxDaysOverdue: 36,
      receivables: [
        {
          number: 77,
          amountCents: 300_000,
          dueOn: "2026-10-24",
          daysOverdue: 36,
        },
      ],
    },
    {
      customerCode: "C-1",
      companyName: "Alpha Electric Ltd",
      seller: "Seller A",
      state: "PB",
      overdueCents: 150_000,
      maxDaysOverdue: 12,
      receivables: [
        {
          number: 81,
          amountCents: 100_000,
          dueOn: "2026-11-17",
          daysOverdue: 12,
        },
        {
          number: 82,
          amountCents: 50_000,
          dueOn: "2026-11-28",
          daysOverdue: 1,
        },
      ],
    },
    {
      customerCode: "C-2",
      companyName: "Beta Works Ltd",
      seller: "Seller B",
      state: "RN",
      overdueCents: 20_000,
      maxDaysOverdue: 1,
      receivables: [
        {
          number: 90,
          amountCents: 20_000,
          dueOn: "2026-11-28",
          daysOverdue: 1,
        },
      ],
    },
  ],
};

type Received = { url: string; authorization: string | null };

function serveDashboard(
  options: {
    weeksByStart?: Record<string, JsonBodyType>;
    overdueBody?: JsonBodyType;
  } = {},
) {
  const received: Received[] = [];
  const weeksByStart = options.weeksByStart ?? weeks;
  server.use(
    http.get(weeklyUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      const weekStart = new URL(request.url).searchParams.get("weekStart");
      return HttpResponse.json(weeksByStart[weekStart ?? "latest"]);
    }),
    http.get(overdueUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return HttpResponse.json(options.overdueBody ?? overdue);
    }),
  );
  return received;
}

function holdResponse() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { pending, release };
}

function renderDashboard() {
  // The weekly query sets its own retry (one, none for a week without data),
  // so its retry runs without delay here.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  });
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: () => ({ Authorization: "Bearer manager-token" }),
    }),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <DashboardPage />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return { queryClient };
}

const region = (name: string | RegExp) => screen.getByRole("region", { name });

async function openOverdueTab() {
  await userEvent.click(
    screen.getByRole("tab", { name: "Clientes em atraso" }),
  );
  return screen.findByRole("table");
}

function rowNames(table: HTMLElement) {
  return within(table)
    .getAllByRole("button", { expanded: false })
    .map((button) => button.textContent);
}

beforeEach(() => {
  mode.source = "api";
});
afterEach(() => {
  mode.source = "api";
});

describe("DashboardPage in api mode", () => {
  it("opens on the last closed week with totals, change, overdue count, and breakdowns", async () => {
    const received = serveDashboard();
    renderDashboard();

    expect(
      await screen.findByText("23/11/2026 a 29/11/2026"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Painel" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Semana" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(region("Faturamento da semana")).getByText("R$ 184.500,00"),
    ).toBeInTheDocument();
    const previous = region(/^Semana anterior/);
    expect(
      within(previous).getByRole("heading", {
        name: "Semana anterior (16/11 a 22/11)",
      }),
    ).toBeInTheDocument();
    expect(within(previous).getByText("R$ 161.200,00")).toBeInTheDocument();
    expect(
      within(previous).getByText("▲ +14,5% · +R$ 23.300,00"),
    ).toBeInTheDocument();
    expect(within(previous).getByText(/^Alta de 14,5%/)).toBeInTheDocument();
    expect(
      await within(region("Clientes em atraso hoje")).findByText("3"),
    ).toBeInTheDocument();

    const sellers = within(region("Por vendedor")).getAllByRole("listitem");
    expect(sellers.map((item) => item.textContent)).toEqual([
      expect.stringContaining("Seller B"),
      expect.stringContaining("Seller A"),
    ]);
    expect(within(sellers[0]).getByText("R$ 100.000,00")).toBeInTheDocument();
    const states = within(region("Por estado")).getAllByRole("listitem");
    expect(states.map((item) => item.textContent)).toEqual([
      expect.stringContaining("PE"),
      expect.stringContaining("PB"),
    ]);

    expect(received).toEqual(
      expect.arrayContaining([
        { url: weeklyUrl, authorization: "Bearer manager-token" },
        { url: overdueUrl, authorization: "Bearer manager-token" },
      ]),
    );
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it("shows a week without revenue as zero and empty breakdowns", async () => {
    serveDashboard({
      weeksByStart: {
        latest: {
          ...weeks.latest,
          totalCents: 0,
          previousTotalCents: 0,
          bySeller: [],
          byState: [],
        },
      },
    });
    renderDashboard();

    expect(
      await within(
        await screen.findByRole("region", { name: "Faturamento da semana" }),
      ).findByText("R$ 0,00"),
    ).toBeInTheDocument();
    expect(
      within(region(/^Semana anterior/)).getByText(
        "sem faturamento na semana anterior",
      ),
    ).toBeInTheDocument();
    expect(
      within(region("Por vendedor")).getByText("Sem faturamento nesta semana."),
    ).toBeInTheDocument();
    expect(
      within(region("Por estado")).getByText("Sem faturamento nesta semana."),
    ).toBeInTheDocument();
  });

  it("goes back one week and returns, never past the last closed week", async () => {
    const received = serveDashboard();
    const previousWeek = holdResponse();
    server.use(
      http.get(weeklyUrl, async ({ request }) => {
        received.push({
          url: request.url,
          authorization: request.headers.get("Authorization"),
        });
        const weekStart = new URL(request.url).searchParams.get("weekStart");
        if (weekStart === "2026-11-16") await previousWeek.pending;
        return HttpResponse.json(weeks[weekStart ?? "latest"]);
      }),
    );
    renderDashboard();
    await screen.findByText("23/11/2026 a 29/11/2026");
    expect(await screen.findAllByText("R$ 184.500,00")).not.toHaveLength(0);
    const next = screen.getByRole("button", { name: "Próxima semana" });
    expect(next).toBeDisabled();

    await userEvent.click(
      screen.getByRole("button", { name: "Semana anterior" }),
    );

    // While the new week loads, no figure of the week before is on screen.
    expect(
      await screen.findByText("16/11/2026 a 22/11/2026"),
    ).toBeInTheDocument();
    const panel = screen.getByRole("tabpanel", { name: "Semana" });
    expect(within(panel).getAllByRole("status")[0]).toHaveTextContent(
      "Carregando…",
    );
    expect(document.body).not.toHaveTextContent("184.500,00");
    expect(document.body).not.toHaveTextContent("161.200,00");
    previousWeek.release();

    expect(
      await within(
        await screen.findByRole("region", { name: "Faturamento da semana" }),
      ).findByText("R$ 161.200,00"),
    ).toBeInTheDocument();
    expect(received.map((request) => request.url)).toContain(
      `${weeklyUrl}?weekStart=2026-11-16`,
    );
    expect(next).toBeEnabled();

    await userEvent.click(next);

    expect(
      await screen.findByText("23/11/2026 a 29/11/2026"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Próxima semana" }),
    ).toBeDisabled();
  });

  it("goes back past 2026-10-12 and shows the earlier week's figures", async () => {
    const received = serveDashboard({
      weeksByStart: {
        latest: week(
          "2026-10-19",
          "2026-10-25",
          ["2026-10-12", "2026-10-18"],
          20_000_000,
          10_000_000,
        ),
        "2026-10-12": week(
          "2026-10-12",
          "2026-10-18",
          ["2026-10-05", "2026-10-11"],
          10_000_000,
          15_230_000,
        ),
        "2026-10-05": week(
          "2026-10-05",
          "2026-10-11",
          ["2026-09-28", "2026-10-04"],
          15_230_000,
          9_000_000,
        ),
      },
    });
    renderDashboard();
    await screen.findByText("19/10/2026 a 25/10/2026");
    await userEvent.click(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    await screen.findByText("12/10/2026 a 18/10/2026");
    expect(
      await within(region("Faturamento da semana")).findByText("R$ 100.000,00"),
    ).toBeInTheDocument();

    const previous = screen.getByRole("button", { name: "Semana anterior" });
    expect(previous).toBeEnabled();
    await userEvent.click(previous);

    expect(
      await screen.findByText("05/10/2026 a 11/10/2026"),
    ).toBeInTheDocument();
    expect(
      await within(region("Faturamento da semana")).findByText("R$ 152.300,00"),
    ).toBeInTheDocument();
    expect(received.map((request) => request.url)).toContain(
      `${weeklyUrl}?weekStart=2026-10-05`,
    );
  });

  it("shows a week the API reports without data and stops going back", async () => {
    const received = serveDashboard({
      weeksByStart: {
        latest: week(
          "2026-10-19",
          "2026-10-25",
          ["2026-10-12", "2026-10-18"],
          20_000_000,
          10_000_000,
        ),
      },
    });
    server.use(
      http.get(weeklyUrl, ({ request }) => {
        received.push({ url: request.url, authorization: null });
        return new URL(request.url).searchParams.has("weekStart")
          ? HttpResponse.json(
              {
                type: "about:blank",
                title: "Bad Request",
                status: 400,
                detail:
                  "Revenue is available only for weeks that end on or after 2026-10-19.",
                reason: "not_covered",
              },
              {
                status: 400,
                headers: { "Content-Type": "application/problem+json" },
              },
            )
          : HttpResponse.json(
              week(
                "2026-10-19",
                "2026-10-25",
                ["2026-10-12", "2026-10-18"],
                20_000_000,
                10_000_000,
              ),
            );
      }),
    );
    renderDashboard();
    await screen.findByText("19/10/2026 a 25/10/2026");

    await userEvent.click(
      screen.getByRole("button", { name: "Semana anterior" }),
    );

    const panel = screen.getByRole("tabpanel", { name: "Semana" });
    expect(
      await within(panel).findByText("Sem dados para esta semana"),
    ).toHaveAttribute("role", "status");
    expect(screen.getByText("12/10/2026 a 18/10/2026")).toBeInTheDocument();
    expect(within(panel).queryByRole("alert")).not.toBeInTheDocument();
    expect(
      within(panel).queryByRole("button", { name: "Tentar novamente" }),
    ).not.toBeInTheDocument();
    expect(
      within(panel).queryByRole("region", { name: "Faturamento da semana" }),
    ).not.toBeInTheDocument();
    expect(
      within(panel).queryByRole("region", { name: "Por vendedor" }),
    ).not.toBeInTheDocument();
    expect(within(panel).queryByText("R$ 200.000,00")).not.toBeInTheDocument();

    const previous = screen.getByRole("button", { name: "Semana anterior" });
    expect(previous).toBeDisabled();
    await userEvent.click(previous);
    const weekStarts = received
      .map((request) => new URL(request.url).searchParams.get("weekStart"))
      .filter((value): value is string => value !== null);
    expect(weekStarts).toEqual(["2026-10-12"]);

    await userEvent.click(
      screen.getByRole("button", { name: "Próxima semana" }),
    );
    expect(
      await within(region("Faturamento da semana")).findByText("R$ 200.000,00"),
    ).toBeInTheDocument();
    expect(screen.getByText("19/10/2026 a 25/10/2026")).toBeInTheDocument();
  });

  it.each([
    ["reason open", { status: 400, reason: "open" }],
    ["reason not-covered", { status: 400, reason: "not-covered" }],
    [
      "no reason, even when the detail says the week is not covered",
      { status: 400, detail: "not_covered: the ERP does not cover this week." },
    ],
  ])(
    "shows the error state for a 400 with %s",
    async (_label, body: JsonBodyType) => {
      serveDashboard();
      server.use(
        http.get(weeklyUrl, ({ request }) =>
          new URL(request.url).searchParams.has("weekStart")
            ? HttpResponse.json(body, { status: 400 })
            : HttpResponse.json(weeks.latest),
        ),
      );
      renderDashboard();
      await screen.findByText("23/11/2026 a 29/11/2026");

      await userEvent.click(
        screen.getByRole("button", { name: "Semana anterior" }),
      );

      const panel = screen.getByRole("tabpanel", { name: "Semana" });
      expect(await within(panel).findByRole("alert")).toHaveTextContent(
        "Não foi possível carregar os dados.",
      );
      expect(
        within(panel).getByRole("button", { name: "Tentar novamente" }),
      ).toBeInTheDocument();
      expect(
        within(panel).queryByText("Sem dados para esta semana"),
      ).not.toBeInTheDocument();
    },
  );

  it("keeps the latest selection when an abandoned week answers late", async () => {
    const slow = holdResponse();
    serveDashboard();
    server.use(
      http.get(weeklyUrl, async ({ request }) => {
        const weekStart = new URL(request.url).searchParams.get("weekStart");
        if (weekStart === "2026-11-16") {
          await slow.pending;
        }
        return HttpResponse.json(weeks[weekStart ?? "latest"]);
      }),
    );
    renderDashboard();
    await screen.findByText("23/11/2026 a 29/11/2026");

    await userEvent.click(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    expect(
      await within(region("Faturamento da semana")).findByText("R$ 150.000,00"),
    ).toBeInTheDocument();
    slow.release();

    await waitFor(() =>
      expect(screen.getByText("09/11/2026 a 15/11/2026")).toBeInTheDocument(),
    );
    expect(
      within(region("Faturamento da semana")).getByText("R$ 150.000,00"),
    ).toBeInTheDocument();
    expect(screen.queryByText("R$ 161.200,00")).not.toBeInTheDocument();
    expect(
      screen.queryByText("16/11/2026 a 22/11/2026"),
    ).not.toBeInTheDocument();
  });

  it("shows both years when the comparison week crosses New Year", async () => {
    serveDashboard({
      weeksByStart: {
        latest: week(
          "2027-01-04",
          "2027-01-10",
          ["2026-12-28", "2027-01-03"],
          18_450_000,
          16_120_000,
        ),
      },
    });
    renderDashboard();

    expect(
      await screen.findByRole("region", {
        name: "Semana anterior (28/12/2026 a 03/01/2027)",
      }),
    ).toBeInTheDocument();
  });

  it("shows today's overdue count above the tabs, outside the week panel and navigation", async () => {
    const requests = serveDashboard();
    const overdueReads = () =>
      requests.filter(({ url }) => url.startsWith(overdueUrl)).length;
    renderDashboard();
    const card = region("Clientes em atraso hoje");
    expect(await within(card).findByText("3")).toBeInTheDocument();
    expect(within(card).getByText("Posição em 29/11/2026")).toBeVisible();
    const tabs = screen.getByRole("tablist", { name: "Painel do comercial" });
    expect(
      card.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const panel = screen.getByRole("tabpanel", { name: "Semana" });
    expect(panel).not.toContainElement(card);
    expect(
      within(panel).queryByRole("region", { name: /Clientes em atraso/ }),
    ).not.toBeInTheDocument();

    await screen.findByText("23/11/2026 a 29/11/2026");
    const readsBefore = overdueReads();
    await userEvent.click(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    await screen.findByText("16/11/2026 a 22/11/2026");
    expect(within(card).getByText("3")).toBeInTheDocument();
    expect(within(card).getByText("Posição em 29/11/2026")).toBeVisible();
    expect(overdueReads()).toBe(readsBefore);
  });

  it("keeps the overdue position date independent of the selected revenue week", async () => {
    serveDashboard();
    renderDashboard();
    await screen.findByText("23/11/2026 a 29/11/2026");
    await userEvent.click(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    await screen.findByText("16/11/2026 a 22/11/2026");
    const card = region("Clientes em atraso hoje");
    expect(within(card).getByText("3")).toBeInTheDocument();
    expect(within(card).getByText("Posição em 29/11/2026")).toBeInTheDocument();
  });

  it("keeps the navigation limit current when a newer closed week arrives", async () => {
    let lastClosed = weeks.latest;
    serveDashboard();
    server.use(
      http.get(weeklyUrl, ({ request }) => {
        const start = new URL(request.url).searchParams.get("weekStart");
        if (start === weeks.latest.week.start)
          return HttpResponse.json(weeks.latest);
        return HttpResponse.json(start ? weeks[start] : lastClosed);
      }),
    );
    const { queryClient } = renderDashboard();
    const back = screen.getByRole("button", { name: "Semana anterior" });
    const next = screen.getByRole("button", { name: "Próxima semana" });
    await screen.findByText("23/11/2026 a 29/11/2026");
    await userEvent.click(back);
    expect(
      within(
        await screen.findByRole("region", { name: "Faturamento da semana" }),
      ).getByText("R$ 161.200,00"),
    ).toBeInTheDocument();
    await userEvent.click(next);
    await screen.findByText("23/11/2026 a 29/11/2026");

    lastClosed = week(
      "2026-11-30",
      "2026-12-06",
      ["2026-11-23", "2026-11-29"],
      22_000_000,
      18_450_000,
    );
    await queryClient.refetchQueries({
      queryKey: ["sales-dashboard", "api", "weekly-revenue", "latest"],
      exact: true,
    });
    await screen.findByText("30/11/2026 a 06/12/2026");
    await userEvent.click(back);
    await screen.findByText("23/11/2026 a 29/11/2026");
    expect(next).toBeEnabled();
    await userEvent.click(next);
    expect(
      await screen.findByText("30/11/2026 a 06/12/2026"),
    ).toBeInTheDocument();
    expect(next).toBeDisabled();
  });

  it("clears the failed week's date label while keeping recovery available", async () => {
    serveDashboard();
    server.use(
      http.get(weeklyUrl, ({ request }) =>
        new URL(request.url).searchParams.has("weekStart")
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json(weeks.latest),
      ),
    );
    renderDashboard();
    await screen.findByText("23/11/2026 a 29/11/2026");
    await userEvent.click(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar os dados.",
    );
    expect(
      screen.queryByText("16/11/2026 a 22/11/2026"),
    ).not.toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Próxima semana" });
    await userEvent.click(next);
    expect(
      await screen.findByText("23/11/2026 a 29/11/2026"),
    ).toBeInTheDocument();
    expect(next).toBeDisabled();
  });

  it("shows loading without amounts while the week is pending", async () => {
    const hold = holdResponse();
    serveDashboard();
    server.use(
      http.get(weeklyUrl, async () => {
        await hold.pending;
        return HttpResponse.json(weeks.latest);
      }),
    );
    renderDashboard();

    const panel = await screen.findByRole("tabpanel", { name: "Semana" });
    expect(within(panel).getAllByRole("status")[0]).toHaveTextContent(
      "Carregando…",
    );
    expect(within(panel).queryByText("R$ 184.500,00")).not.toBeInTheDocument();
    hold.release();
    expect(await screen.findByText("R$ 184.500,00")).toBeInTheDocument();
  });

  it("shows an error without amounts after a server error, and retries", async () => {
    serveDashboard();
    server.use(
      http.get(weeklyUrl, () => HttpResponse.json({}, { status: 500 })),
    );
    renderDashboard();

    const panel = await screen.findByRole("tabpanel", { name: "Semana" });
    expect(
      await within(panel).findByText("Não foi possível carregar os dados."),
    ).toBeInTheDocument();
    expect(within(panel).queryByText(/R\$/)).not.toBeInTheDocument();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();

    server.use(http.get(weeklyUrl, () => HttpResponse.json(weeks.latest)));
    await userEvent.click(
      within(panel).getByRole("button", { name: "Tentar novamente" }),
    );

    expect(await within(panel).findByText("R$ 184.500,00")).toBeInTheDocument();
    expect(
      within(panel).queryByText("Não foi possível carregar os dados."),
    ).not.toBeInTheDocument();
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

    expect(await screen.findByText("R$ 184.500,00")).toBeInTheDocument();
    const count = region("Clientes em atraso hoje");
    expect(
      await within(count).findByText("Não foi possível carregar os dados."),
    ).toBeInTheDocument();
    expect(
      within(count).getByRole("button", { name: "Tentar novamente" }),
    ).toBeInTheDocument();
    expect(within(count).queryByText(/Posição em/)).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("tab", { name: "Clientes em atraso" }),
    );
    const panel = screen.getByRole("tabpanel", { name: "Clientes em atraso" });
    expect(
      within(panel).getByText("Não foi possível carregar os dados."),
    ).toBeInTheDocument();
    expect(within(panel).queryByRole("table")).not.toBeInTheDocument();
  });

  it("hides figures already on screen when a later request is rejected with 401", async () => {
    serveDashboard();
    const { queryClient } = renderDashboard();
    expect(await screen.findByText("R$ 184.500,00")).toBeInTheDocument();

    server.use(
      http.get(weeklyUrl, () => HttpResponse.json({}, { status: 401 })),
      http.get(overdueUrl, () => HttpResponse.json({}, { status: 401 })),
    );
    await queryClient.refetchQueries();

    await waitFor(() =>
      expect(
        screen.getAllByText("Não foi possível carregar os dados."),
      ).toHaveLength(2),
    );
    // No amount loaded before stays anywhere: totals, change, or breakdowns.
    expect(document.body).not.toHaveTextContent(/R\$/);
    expect(document.body).not.toHaveTextContent(/Seller [AB]/);
  });
});

describe("DashboardPage overdue tab", () => {
  it("lists every portfolio in the API order with the four columns", async () => {
    serveDashboard();
    renderDashboard();

    const table = await openOverdueTab();

    expect(
      within(
        screen.getByRole("tabpanel", { name: "Clientes em atraso" }),
      ).getByText("Posição em 29/11/2026"),
    ).toBeInTheDocument();
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Cliente", "Vendedor", "Valor vencido", "Maior atraso"]);
    expect(rowNames(table)).toEqual([
      "Gamma Supplies Ltd",
      "Alpha Electric Ltd",
      "Beta Works Ltd",
    ]);
    const gamma = within(table).getByRole("row", {
      name: /Gamma Supplies Ltd/,
    });
    expect(within(gamma).getByText("Seller B")).toBeInTheDocument();
    expect(within(gamma).getByText("R$ 3.000,00")).toBeInTheDocument();
    expect(within(gamma).getByText("36 dias")).toBeInTheDocument();
    const beta = within(table).getByRole("row", { name: /Beta Works Ltd/ });
    expect(within(beta).getByText("1 dia")).toBeInTheDocument();
  });

  it("filters by seller, keeping the order, and lists each seller once", async () => {
    serveDashboard();
    renderDashboard();
    const table = await openOverdueTab();
    const filter = screen.getByRole("combobox", { name: "Vendedor" });

    expect(
      within(filter)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Todas as carteiras", "Seller A", "Seller B"]);
    expect(filter).toHaveDisplayValue("Todas as carteiras");

    await userEvent.selectOptions(filter, "Seller B");
    expect(rowNames(table)).toEqual(["Gamma Supplies Ltd", "Beta Works Ltd"]);

    await userEvent.selectOptions(filter, "Todas as carteiras");
    expect(rowNames(table)).toHaveLength(3);
  });

  it("returns to every portfolio when the chosen seller leaves the list on refresh", async () => {
    serveDashboard();
    const { queryClient } = renderDashboard();
    await openOverdueTab();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Vendedor" }),
      "Seller B",
    );

    serveDashboard({
      overdueBody: {
        ...overdue,
        customers: overdue.customers.filter((c) => c.seller === "Seller A"),
      },
    });
    await queryClient.refetchQueries();

    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Vendedor" }),
      ).toHaveDisplayValue("Todas as carteiras"),
    );
    expect(rowNames(screen.getByRole("table"))).toEqual(["Alpha Electric Ltd"]);
  });

  it("expands and collapses a customer's receivables with the keyboard", async () => {
    serveDashboard();
    renderDashboard();
    const table = await openOverdueTab();
    const alpha = within(table).getByRole("button", {
      name: "Alpha Electric Ltd",
    });

    alpha.focus();
    await userEvent.keyboard("{Enter}");

    expect(alpha).toHaveAttribute("aria-expanded", "true");
    const details = screen.getByRole("list", {
      name: "Títulos vencidos de Alpha Electric Ltd",
    });
    const items = within(details).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("Título 81")).toBeInTheDocument();
    expect(within(items[0]).getByText("R$ 1.000,00")).toBeInTheDocument();
    expect(
      within(items[0]).getByText("Vencimento 17/11/2026"),
    ).toBeInTheDocument();
    expect(within(items[0]).getByText("12 dias de atraso")).toBeInTheDocument();
    expect(within(items[1]).getByText("1 dia de atraso")).toBeInTheDocument();

    await userEvent.keyboard("{Enter}");

    expect(alpha).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("list", {
        name: "Títulos vencidos de Alpha Electric Ltd",
      }),
    ).not.toBeInTheDocument();
  });

  it("says no customer is overdue and counts zero", async () => {
    serveDashboard({ overdueBody: { asOf: "2026-11-29", customers: [] } });
    renderDashboard();

    expect(
      await within(
        await screen.findByRole("region", { name: "Clientes em atraso hoje" }),
      ).findByText("0"),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("tab", { name: "Clientes em atraso" }),
    );
    expect(screen.getByText("Nenhum cliente em atraso.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("resets a removed seller and keeps all portfolios when that seller returns", async () => {
    serveDashboard();
    const { queryClient } = renderDashboard();
    const table = await openOverdueTab();
    const select = screen.getByRole("combobox", { name: "Vendedor" });
    await userEvent.selectOptions(select, "Seller A");
    expect(rowNames(table)).toEqual(["Alpha Electric Ltd"]);

    const refetch = () =>
      queryClient.refetchQueries({
        queryKey: ["sales-dashboard", "api", "overdue-customers", "all"],
        exact: true,
      });
    server.use(
      http.get(overdueUrl, () =>
        HttpResponse.json({
          ...overdue,
          asOf: "2026-11-30",
          customers: overdue.customers.filter(
            ({ seller }) => seller === "Seller B",
          ),
        }),
      ),
    );
    await refetch();
    await within(
      screen.getByRole("tabpanel", { name: "Clientes em atraso" }),
    ).findByText("Posição em 30/11/2026");
    expect(select).toHaveValue("");
    expect(rowNames(table)).toEqual(["Gamma Supplies Ltd", "Beta Works Ltd"]);

    server.use(http.get(overdueUrl, () => HttpResponse.json(overdue)));
    await refetch();
    await within(
      screen.getByRole("tabpanel", { name: "Clientes em atraso" }),
    ).findByText("Posição em 29/11/2026");
    expect(select).toHaveValue("");
    expect(rowNames(table)).toEqual([
      "Gamma Supplies Ltd",
      "Alpha Electric Ltd",
      "Beta Works Ltd",
    ]);
  });

  it("keeps both tab panels linked while moving focus with the arrow keys", async () => {
    serveDashboard();
    renderDashboard();
    const weekTab = await screen.findByRole("tab", { name: "Semana" });
    const overdueTab = screen.getByRole("tab", { name: "Clientes em atraso" });
    const panels = [weekTab, overdueTab].map((tab) => {
      const id = tab.getAttribute("aria-controls");
      const matches = Array.from(
        document.querySelectorAll("[role=tabpanel]"),
      ).filter((panel) => panel.id === id);
      expect(matches).toHaveLength(1);
      expect(matches[0]).toHaveAttribute("aria-labelledby", tab.id);
      return matches[0];
    });
    expect(screen.getAllByRole("tabpanel")).toEqual([panels[0]]);
    expect(panels[0]).toHaveAttribute("tabindex", "0");
    expect(panels[1]).not.toBeVisible();
    expect(panels[1]).toHaveAttribute("tabindex", "-1");

    weekTab.focus();
    await userEvent.keyboard("{ArrowRight}");

    expect(overdueTab).toHaveFocus();
    expect(overdueTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("tabpanel")).toEqual([panels[1]]);
    expect(panels[0]).not.toBeVisible();
    expect(panels[0]).toHaveAttribute("tabindex", "-1");
    expect(panels[1]).toHaveAttribute("tabindex", "0");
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
      expect(
        await within(
          await screen.findByRole("region", { name: "Por vendedor" }),
        ).findByText(/Lívia Prado/),
      ).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole("tab", { name: "Clientes em atraso" }),
      );
      expect(
        await screen.findByText("Elétrica Exemplo Ltda"),
      ).toBeInTheDocument();
      expect(screen.getByText(notice)).toBeInTheDocument();
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", record);
    }
  });

  it("stops at the first sample week after four steps back", async () => {
    mode.source = "example";
    renderDashboard();
    const panel = await screen.findByRole("tabpanel", { name: "Semana" });
    const previous = () =>
      screen.getByRole("button", { name: "Semana anterior" });
    await within(panel).findByRole("region", { name: "Por vendedor" });

    for (let step = 0; step < 3; step += 1) {
      await userEvent.click(previous());
      expect(
        await within(panel).findByRole("region", { name: "Por vendedor" }),
      ).toBeInTheDocument();
    }
    expect(previous()).toBeEnabled();
    await userEvent.click(previous());

    expect(
      await within(panel).findByText("Sem dados para esta semana"),
    ).toBeInTheDocument();
    expect(previous()).toBeDisabled();
    expect(screen.getByText(notice)).toBeInTheDocument();
  });
});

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

async function openMonthlyTab() {
  await userEvent.click(screen.getByRole("tab", { name: "Evolução mensal" }));
  return within(screen.getByRole("tabpanel", { name: "Evolução mensal" }));
}

function revenueBar(chart: HTMLElement, month: string, series: string) {
  return chart.querySelector(
    `rect[data-month="${month}"][data-series="${series}"]`,
  );
}

describe("DashboardPage monthly series", () => {
  it("loads only after activating the third tab and announces the partial month", async () => {
    const held = holdResponse();
    const requests = serveMonthlyResponse(async () => {
      await held.pending;
      return HttpResponse.json(monthlySeries);
    });
    renderDashboard();

    try {
      const week = screen.getByRole("tab", { name: "Semana" });
      await within(screen.getByRole("tabpanel", { name: "Semana" })).findByRole(
        "region",
        { name: "Por vendedor" },
      );
      expect(requests).toEqual([]);
      const monthly = screen.getByRole("tab", { name: "Evolução mensal" });
      expect(screen.getAllByRole("tab").at(-1)).toBe(monthly);
      expect(screen.getAllByRole("tab")).toHaveLength(3);

      week.focus();
      await userEvent.keyboard("{End}");

      expect(monthly).toHaveFocus();
      expect(monthly).toHaveAttribute("aria-selected", "true");
      const panel = screen.getByRole("tabpanel", { name: "Evolução mensal" });
      expect(panel.id).toBe(monthly.getAttribute("aria-controls"));
      expect(panel).toHaveAttribute("aria-labelledby", monthly.id);
      expect(screen.getAllByRole("tabpanel")).toEqual([panel]);
      const content = within(panel);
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

    const unavailable = panel.getByRole("button", {
      name: /jan\/2025.*sem dados/i,
    });
    expect(unavailable).not.toHaveAccessibleName(/R\$\s0,00/);
    expect(within(unavailable).getByText("sem dados")).toBeVisible();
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

    unavailable.focus();
    expect(unavailable).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(unavailable);
    expect(unavailable).toHaveAttribute("aria-pressed", "false");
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

    await userEvent.click(screen.getByRole("tab", { name: "Semana" }));
    expect(
      await within(screen.getByRole("tabpanel", { name: "Semana" })).findByText(
        "Faturamento da semana",
      ),
    ).toBeInTheDocument();
    expect(await openOverdueTab()).toBeInTheDocument();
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

    await user.tab();
    expect(
      screen.getByRole("tabpanel", { name: "Evolução mensal" }),
    ).toHaveFocus();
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

  it("keeps the newer selection when a delayed response arrives and restores it after switching tabs", async () => {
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

      await userEvent.click(screen.getByRole("tab", { name: "Semana" }));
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
      await userEvent.click(screen.getByRole("tab", { name: "Semana" }));
      expect(await screen.findByText("Faturamento da semana")).toBeVisible();
      expect(await openOverdueTab()).toBeVisible();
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
      renderDashboard();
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
          await userEvent.click(screen.getByRole("tab", { name: "Semana" }));
          await openMonthlyTab();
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
