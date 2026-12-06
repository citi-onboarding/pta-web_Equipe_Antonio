import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
