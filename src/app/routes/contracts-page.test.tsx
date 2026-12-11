import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { ContractsPage } from "./contracts-page";

const mode = vi.hoisted(() => ({
  source: "api" as "api" | "example",
  noticesSource: "example" as "api" | "example",
}));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_CONTRACTS_SOURCE() {
        return mode.source;
      },
      get VITE_NOTICES_SOURCE() {
        return mode.noticesSource;
      },
    },
  };
});

const apiOrigin = "http://localhost:3001";
const contractsUrl = `${apiOrigin}/api/v1/contracts`;
const noticesUrl = `${apiOrigin}/api/v1/notices`;
const notice = "Contratos inventados · a lista real ainda não está ligada.";
const errorMessage = "Não foi possível carregar os contratos.";

const contractList = {
  asOf: "2026-12-04",
  contracts: [
    {
      number: "CT-2",
      customer: { code: "C-2", companyName: "Delta Lighting Ltd" },
      endsOn: "2027-01-01",
      noticeDeadline: "2026-12-02",
      situation: "notice_overdue",
      hasAmendment: true,
    },
    {
      number: "CT-1",
      customer: { code: "C-1", companyName: "Echo Cables Ltd" },
      endsOn: "2027-03-31",
      noticeDeadline: "2027-03-01",
      situation: "on_track",
      hasAmendment: false,
    },
  ],
};

const contractNotices = {
  asOf: "2026-12-04",
  notices: [
    {
      kind: "contract_notice_overdue",
      title: "Prazo de aviso vencido",
      detail: "Contrato EX-2026-044: o prazo de aviso venceu em 30/11/2026.",
      referenceDate: "2026-11-30",
      link: "/contratos",
    },
    {
      kind: "contract_notice",
      title: "Prazo de aviso de contrato",
      detail: "Contrato EX-2026-031: avisar até 31/01/2027.",
      referenceDate: "2027-01-31",
      link: "/contratos",
    },
  ],
};

const requested: string[] = [];
const onRequest = ({ request }: { request: Request }) => {
  requested.push(request.url);
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  mode.source = "api";
  mode.noticesSource = "example";
  server.events.removeListener("request:start", onRequest);
  requested.length = 0;
});

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider
        value={{
          publicClient: createApiClient({ baseUrl: apiOrigin }),
          protectedClient: createApiClient({
            baseUrl: apiOrigin,
            getAuthHeaders: () => ({ Authorization: "Bearer manager-token" }),
          }),
        }}
      >
        <MemoryRouter>
          <ContractsPage />
        </MemoryRouter>
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return queryClient;
}

function companyNames() {
  return screen
    .queryAllByRole("row")
    .slice(1)
    .map((row) => row.querySelector("td")?.textContent);
}

describe("ContractsPage with the API", () => {
  it("shows the API contract notices in server order before the table", async () => {
    mode.noticesSource = "api";
    const authorizations: (string | null)[] = [];
    server.use(
      http.get(contractsUrl, () => HttpResponse.json(contractList)),
      http.get(noticesUrl, ({ request }) => {
        authorizations.push(request.headers.get("Authorization"));
        return HttpResponse.json(contractNotices);
      }),
    );

    renderPage();

    const region = await screen.findByRole("region", {
      name: "2 contratos pedem aviso",
    });
    expect(within(region).getByText("Prazo de aviso vencido")).toBeVisible();
    expect(
      within(region).getByText(
        "Contrato EX-2026-044: o prazo de aviso venceu em 30/11/2026.",
      ),
    ).toBeVisible();
    expect(
      within(region).getByText("Contrato EX-2026-031: avisar até 31/01/2027."),
    ).toBeVisible();
    expect(
      within(region)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/contratos", "/contratos"]);
    const table = await screen.findByRole("table");
    expect(
      region.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(authorizations).toEqual(["Bearer manager-token"]);
  });

  it("hides the strip when the API has no contract notices", async () => {
    mode.noticesSource = "api";
    server.events.on("request:start", onRequest);
    server.use(
      http.get(contractsUrl, () => HttpResponse.json(contractList)),
      http.get(noticesUrl, () =>
        HttpResponse.json({ asOf: "2026-12-04", notices: [] }),
      ),
    );

    renderPage();

    expect(await screen.findByRole("table")).toBeVisible();
    expect(
      screen.queryByRole("heading", {
        name: /contratos pedem aviso|contrato pede aviso/,
      }),
    ).toBeNull();
    expect(requested).toContain(noticesUrl);
  });

  it("keeps the contracts table available when the notices request fails", async () => {
    mode.noticesSource = "api";
    server.events.on("request:start", onRequest);
    server.use(
      http.get(contractsUrl, () => HttpResponse.json(contractList)),
      http.get(noticesUrl, () => HttpResponse.json({}, { status: 500 })),
    );

    renderPage();

    expect(await screen.findByText("Delta Lighting Ltd")).toBeVisible();
    expect(screen.getByRole("table")).toBeVisible();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /não foi possível carregar os avisos/i,
    );
    expect(screen.getByRole("table")).toBeVisible();
    expect(requested).toContain(noticesUrl);
  });

  it("S3-45-A2 shows a notices-specific error and retries without losing the contracts", async () => {
    mode.noticesSource = "api";
    let noticeRequests = 0;
    server.use(
      http.get(contractsUrl, () => HttpResponse.json(contractList)),
      http.get(noticesUrl, () => {
        noticeRequests += 1;
        return noticeRequests === 1
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json(contractNotices);
      }),
    );

    renderPage();

    expect(await screen.findByRole("table")).toBeVisible();
    expect(
      await screen.findByText(/não foi possível carregar os avisos/i),
    ).toBeVisible();
    expect(noticeRequests).toBe(1);

    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    );

    expect(
      await screen.findByRole("region", { name: "2 contratos pedem aviso" }),
    ).toBeVisible();
    expect(noticeRequests).toBe(2);
    expect(
      screen.queryByText(/não foi possível carregar os avisos/i),
    ).toBeNull();
    expect(screen.getByRole("table")).toBeVisible();
  });

  it.fails(
    "S3-45-A2 shows a notices-specific error and retries without losing the contracts",
    async () => {
      mode.noticesSource = "api";
      let noticeRequests = 0;
      server.use(
        http.get(contractsUrl, () => HttpResponse.json(contractList)),
        http.get(noticesUrl, () => {
          noticeRequests += 1;
          return noticeRequests === 1
            ? HttpResponse.json({}, { status: 500 })
            : HttpResponse.json(contractNotices);
        }),
      );

      renderPage();

      expect(await screen.findByRole("table")).toBeVisible();
      expect(
        await screen.findByText(/não foi possível carregar os avisos/i),
      ).toBeVisible();
      expect(noticeRequests).toBe(1);

      await userEvent.click(
        screen.getByRole("button", { name: "Tentar de novo" }),
      );

      expect(
        await screen.findByRole("region", { name: "2 contratos pedem aviso" }),
      ).toBeVisible();
      expect(noticeRequests).toBe(2);
      expect(
        screen.queryByText(/não foi possível carregar os avisos/i),
      ).toBeNull();
      expect(screen.getByRole("table")).toBeVisible();
    },
  );

  it("does not request or show notices when source modes differ", async () => {
    server.events.on("request:start", onRequest);
    server.use(
      http.get(contractsUrl, () => HttpResponse.json(contractList)),
      http.get(noticesUrl, () => HttpResponse.json(contractNotices)),
    );

    renderPage();

    expect(await screen.findByRole("table")).toBeVisible();
    expect(requested).not.toContain(noticesUrl);
    expect(
      screen.queryByRole("heading", {
        name: /contratos pedem aviso|contrato pede aviso/,
      }),
    ).toBeNull();
  });

  it("lists the contracts from the API with the session token and no sample note", async () => {
    const authorizations: (string | null)[] = [];
    server.use(
      http.get(contractsUrl, ({ request }) => {
        authorizations.push(request.headers.get("Authorization"));
        return HttpResponse.json(contractList);
      }),
    );

    renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Contratos" }),
    ).toBeVisible();
    expect(await screen.findByText("Delta Lighting Ltd")).toBeVisible();
    expect(companyNames()).toEqual(["Delta Lighting Ltd", "Echo Cables Ltd"]);
    expect(screen.getByText("Aditivo")).toBeVisible();
    expect(authorizations).toEqual(["Bearer manager-token"]);
    expect(screen.queryByText(notice)).toBeNull();
  });

  it("shows the empty message when the API has no contract", async () => {
    server.use(
      http.get(contractsUrl, () =>
        HttpResponse.json({ asOf: "2026-12-04", contracts: [] }),
      ),
    );

    renderPage();

    expect(await screen.findByText("Nenhum contrato cadastrado")).toBeVisible();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows the error on a network failure, with no rows and no samples", async () => {
    server.use(http.get(contractsUrl, () => HttpResponse.error()));

    renderPage();

    expect(await screen.findByText(errorMessage)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Tentar de novo" }),
    ).toBeVisible();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText(notice)).toBeNull();
  });

  it("retries after a server error and then shows the list", async () => {
    let calls = 0;
    server.use(
      http.get(contractsUrl, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ title: "Unavailable" }, { status: 500 })
          : HttpResponse.json(contractList);
      }),
    );

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(errorMessage);
    expect(screen.queryByRole("table")).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    );

    expect(await screen.findByText("Echo Cables Ltd")).toBeVisible();
    expect(screen.queryByText(errorMessage)).toBeNull();
    expect(calls).toBe(2);
  });

  it("hides contracts already on screen when a later request fails", async () => {
    let calls = 0;
    server.use(
      http.get(contractsUrl, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(contractList)
          : HttpResponse.json({ title: "Unavailable" }, { status: 500 });
      }),
    );

    const queryClient = renderPage();
    expect(await screen.findByText("Delta Lighting Ltd")).toBeVisible();

    await queryClient.invalidateQueries({ queryKey: ["contracts"] });

    expect(await screen.findByText(errorMessage)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Tentar de novo" }),
    ).toBeVisible();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("Delta Lighting Ltd")).toBeNull();
    expect(calls).toBe(2);
  });

  it("treats a response outside the contract as an error, not as rows", async () => {
    server.use(
      http.get(contractsUrl, () =>
        HttpResponse.json({
          ...contractList,
          contracts: [{ ...contractList.contracts[0], situation: "ok" }],
        }),
      ),
    );

    renderPage();

    expect(await screen.findByText(errorMessage)).toBeVisible();
    expect(screen.queryByText("Delta Lighting Ltd")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("ContractsPage heading and counts", () => {
  const subtitle =
    "Contratos de fornecimento ordenados pela data limite de aviso, para decidir cada renovação a tempo.";

  /** Each count card as `label count`. */
  function counts() {
    return within(screen.getByRole("list", { name: "Contratos por situação" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent?.replace(/\s+/g, " ").trim());
  }

  it("shows the reference date above the title, the subtitle and the count of each situation", async () => {
    server.use(http.get(contractsUrl, () => HttpResponse.json(contractList)));

    renderPage();

    expect(
      await screen.findByText("Contratos · situação em 04/12/2026"),
    ).toBeVisible();
    expect(screen.getByText(subtitle)).toBeVisible();
    expect(counts()).toEqual([
      "Prazo de aviso vencido1",
      "Avisar em breve0",
      "Em dia1",
      "Vencido0",
    ]);
    expect(screen.queryByText(/^Situação em/)).toBeNull();
  });

  it("counts every contract in exactly one card", async () => {
    const situations = [
      "notice_overdue",
      "notify_by",
      "notify_by",
      "on_track",
      "on_track",
      "on_track",
      "expired",
    ];
    const [template] = contractList.contracts;
    server.use(
      http.get(contractsUrl, () =>
        HttpResponse.json({
          ...contractList,
          contracts: situations.map((situation, index) => ({
            ...template,
            number: `CT-${index + 1}`,
            situation,
          })),
        }),
      ),
    );

    renderPage();

    await screen.findByText("Contratos · situação em 04/12/2026");
    const total = counts()
      .map((card) => Number(card?.match(/\d+$/)?.[0]))
      .reduce((sum, count) => sum + count, 0);
    expect(total).toBe(situations.length);
    expect(counts()).toEqual([
      "Prazo de aviso vencido1",
      "Avisar em breve2",
      "Em dia3",
      "Vencido1",
    ]);
  });

  it("shows a fifth conditional card after Vencido when at least one contract is renewed automatically", async () => {
    const situations = [
      "notice_overdue",
      "notify_by",
      "on_track",
      "expired",
      "renewed_automatically",
      "renewed_automatically",
    ];
    const [template] = contractList.contracts;
    server.use(
      http.get(contractsUrl, () =>
        HttpResponse.json({
          ...contractList,
          contracts: situations.map((situation, index) => ({
            ...template,
            number: `CT-${index + 1}`,
            situation,
          })),
        }),
      ),
    );

    renderPage();

    await screen.findByText("Contratos · situação em 04/12/2026");
    const cards = counts();
    expect(cards).toEqual([
      "Prazo de aviso vencido1",
      "Avisar em breve1",
      "Em dia1",
      "Vencido1",
      "Renovado automaticamente2",
    ]);
    const total = cards
      .map((card) => Number(card?.match(/\d+$/)?.[0]))
      .reduce((sum, count) => sum + count, 0);
    expect(total).toBe(situations.length);
    const items = within(
      screen.getByRole("list", { name: "Contratos por situação" }),
    ).getAllByRole("listitem");
    expect(
      items[4]
        ?.querySelector("svg[aria-hidden=true]")
        ?.getAttribute("data-icon"),
    ).toBe("sync");
  });

  it("keeps the calendar day of the reference date in a time zone west of UTC", async () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");
    server.use(
      http.get(contractsUrl, () =>
        HttpResponse.json({ ...contractList, asOf: "2026-12-31" }),
      ),
    );

    renderPage();

    expect(
      await screen.findByText("Contratos · situação em 31/12/2026"),
    ).toBeVisible();
  });

  it("dates the heading with today in Recife when the list fails, without counts", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T02:30:00Z"));
    server.use(http.get(contractsUrl, () => HttpResponse.error()));

    renderPage();

    expect(await screen.findByText(errorMessage)).toBeVisible();
    expect(
      screen.getByText("Contratos · situação em 07/12/2026"),
    ).toBeVisible();
    expect(
      screen.queryByRole("list", { name: "Contratos por situação" }),
    ).toBeNull();
  });

  it("shows no count for an empty list", async () => {
    server.use(
      http.get(contractsUrl, () =>
        HttpResponse.json({ asOf: "2026-12-04", contracts: [] }),
      ),
    );

    renderPage();

    expect(await screen.findByText("Nenhum contrato cadastrado")).toBeVisible();
    expect(
      screen.queryByRole("list", { name: "Contratos por situação" }),
    ).toBeNull();
  });
});

describe("ContractsPage with samples", () => {
  it("shows labelled sample contracts and sends no request", async () => {
    mode.source = "example";
    server.events.on("request:start", onRequest);

    renderPage();

    expect(await screen.findByText(notice)).toBeVisible();
    expect(await screen.findByText("Comercial Fictícia ME")).toBeVisible();
    expect(
      within(screen.getByRole("table")).getByText("Vencido"),
    ).toBeVisible();
    expect(
      within(screen.getByRole("table")).getByText("Renovado automaticamente"),
    ).toBeVisible();
    expect(
      within(screen.getByRole("list", { name: "Contratos por situação" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent?.replace(/\s+/g, " ").trim()),
    ).toEqual([
      "Prazo de aviso vencido1",
      "Avisar em breve1",
      "Em dia1",
      "Vencido1",
      "Renovado automaticamente1",
    ]);
    expect(requested).toEqual([]);
  });
});
