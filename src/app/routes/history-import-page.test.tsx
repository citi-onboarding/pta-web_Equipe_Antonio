import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  correctedLine,
  issuesFixture,
  ORDERS_FILE,
  pendingLine,
  reportFixture,
  TITLES_FILE,
  titleLine,
} from "@/features/history-load/__tests__/history-load-fixtures";
import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { HistoryImportPage } from "./history-import-page";

const mode = vi.hoisted(() => ({ source: "api" as "api" | "example" }));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_HISTORY_LOAD_SOURCE() {
        return mode.source;
      },
    },
  };
});

afterEach(() => {
  mode.source = "api";
});

const apiOrigin = "http://localhost:3001";
const reportUrl = `${apiOrigin}/api/v1/history-load/report`;
const issuesUrl = `${apiOrigin}/api/v1/history-load/issues`;
const notice = "Números inventados · o relatório real ainda não está ligado.";

type Query = Record<string, string>;

/** Serves the report and answers the list through `answer`, recording queries. */
function serve(
  answer: (query: Query) => Response | Promise<Response>,
  report: JsonBodyType = reportFixture,
) {
  const queries: Query[] = [];
  const reports: string[] = [];
  server.use(
    http.get(reportUrl, ({ request }) => {
      reports.push(request.headers.get("Authorization") ?? "");
      return HttpResponse.json(report);
    }),
    http.get(issuesUrl, ({ request }) => {
      const query = Object.fromEntries(new URL(request.url).searchParams);
      queries.push(query);
      return answer(query);
    }),
  );
  return { queries, reports };
}

function renderPage() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false, retryDelay: 0 } },
        })
      }
    >
      <PortalClientsContext.Provider
        value={{
          publicClient: createApiClient({ baseUrl: apiOrigin }),
          protectedClient: createApiClient({
            baseUrl: apiOrigin,
            getAuthHeaders: () => ({ Authorization: "Bearer admin-token" }),
          }),
        }}
      >
        <HistoryImportPage />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
}

const typeFilter = () =>
  screen.getByRole("combobox", { name: "Tipo de problema" });
const fileFilter = () => screen.getByRole("combobox", { name: "Arquivo" });
/** A row's cells, without the titles shown only on narrow screens. */
const rowValues = (row: HTMLElement) => {
  const copy = row.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll("[data-mobile-label]")
    .forEach((label) => label.remove());
  return copy.textContent;
};
const linesTable = () =>
  screen.findByRole("table", { name: "Linhas da carga" });

describe("HistoryImportPage summary", () => {
  it("shows each file's counts, problem types and the load time", async () => {
    const { reports } = serve(() =>
      HttpResponse.json(issuesFixture([pendingLine])),
    );
    renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Carga do histórico" }),
    ).toBeInTheDocument();
    const orders = await screen.findByRole("region", { name: ORDERS_FILE });
    const counts = (term: string) =>
      within(orders).getByText(term).nextElementSibling?.textContent;
    expect(counts("Lidas")).toBe("15.359");
    expect(counts("Corrigidas")).toBe("412");
    expect(counts("Descartadas")).toBe("30");
    expect(counts("Pendentes")).toBe("18");
    const problems = within(
      within(orders).getByRole("list", { name: "Tipos de problema" }),
    ).getAllByRole("listitem");
    expect(problems.map((item) => item.textContent)).toEqual([
      "Data em outro formato · Corrigida · 412 linhas",
      "Item repetido · Descartada · 30 linhas",
      "Cliente sem correspondência · Pendente · 18 linhas",
    ]);
    expect(
      screen.getByText("Administração · última carga em 03/12 às 10h02"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "O que a última carga leu, corrigiu, descartou e deixou pendente em cada arquivo.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
    expect(reports).toEqual(["Bearer admin-token"]);
  });

  it("shows a load time sent with microseconds", async () => {
    serve(() => HttpResponse.json(issuesFixture([pendingLine])), {
      ...reportFixture,
      run: { ...reportFixture.run, endedAt: "2026-12-03T13:02:30.123456Z" },
    });
    renderPage();

    expect(
      await screen.findByText("Administração · última carga em 03/12 às 10h02"),
    ).toBeInTheDocument();
  });

  it("shows an unknown problem type as received, with its action in words", async () => {
    serve(() => HttpResponse.json(issuesFixture([titleLine])));
    renderPage();

    const titles = await screen.findByRole("region", { name: TITLES_FILE });
    expect(within(titles).getByRole("listitem").textContent).toBe(
      "new_reason · Descartada · 2 linhas",
    );
  });

  it("says the load has not run and shows no filter or list", async () => {
    const { queries } = serve(() => HttpResponse.json(issuesFixture([])), {
      run: null,
      files: [],
    });
    renderPage();

    expect(
      await screen.findByText("A carga ainda não rodou."),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Administração$/)).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(queries).toEqual([]);
  });
});

describe("HistoryImportPage list", () => {
  it("lists the lines with file, formatted line number, action and type", async () => {
    const { queries } = serve(() =>
      HttpResponse.json(issuesFixture([correctedLine, pendingLine])),
    );
    renderPage();

    const table = await linesTable();
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Arquivo", "Linha", "Ação", "Tipo de problema"]);
    expect(
      screen.getByRole("heading", { level: 2, name: "Linhas afetadas" }),
    ).toBeInTheDocument();
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map(rowValues)).toEqual([
      `${ORDERS_FILE}20CorrigidaData em outro formato`,
      `${ORDERS_FILE}8.231PendenteCliente sem correspondência`,
    ]);
    expect(queries).toEqual([{ page: "1" }]);
  });

  it("asks for the chosen type from the first page and shows its lines", async () => {
    const { queries } = serve((query) =>
      HttpResponse.json(
        issuesFixture(
          query.type === "customer_unmatched"
            ? [pendingLine]
            : [correctedLine, titleLine],
        ),
      ),
    );
    renderPage();
    await linesTable();

    expect(
      within(typeFilter())
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "Todos os tipos",
      "Cliente sem correspondência",
      "Data em outro formato",
      "Item repetido",
      "new_reason",
    ]);
    await userEvent.selectOptions(typeFilter(), "Cliente sem correspondência");

    const row = await screen.findByRole("row", { name: /8\.231/ });
    expect(row).toHaveTextContent("Pendente");
    expect(row).toHaveTextContent("Cliente sem correspondência");
    expect(
      screen.queryByText("Data em outro formato", { selector: "td" }),
    ).not.toBeInTheDocument();
    expect(queries.at(-1)).toEqual({ type: "customer_unmatched", page: "1" });
  });

  it("asks for the chosen file and shows only its lines", async () => {
    const { queries } = serve((query) =>
      HttpResponse.json(
        issuesFixture(
          query.file === TITLES_FILE ? [titleLine] : [correctedLine, titleLine],
        ),
      ),
    );
    renderPage();
    await linesTable();

    expect(
      within(fileFilter())
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Todos os arquivos", ORDERS_FILE, TITLES_FILE]);
    await userEvent.selectOptions(fileFilter(), TITLES_FILE);

    await screen.findByText("1 linha");
    const table = await linesTable();
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(
      within(table).getByRole("row", { name: /titulos\.csv/ }),
    ).toBeInTheDocument();
    expect(queries.at(-1)).toEqual({ file: TITLES_FILE, page: "1" });
  });

  it("moves between pages, keeping the filters and disabling the ends", async () => {
    const { queries } = serve((query) =>
      HttpResponse.json(
        issuesFixture(
          [{ ...pendingLine, sourceLine: Number(query.page) * 100 }],
          { page: Number(query.page), total: 120 },
        ),
      ),
    );
    renderPage();
    await linesTable();
    const previous = () => screen.getByRole("button", { name: "Anterior" });
    const next = () => screen.getByRole("button", { name: "Próxima" });

    expect(screen.getByText("Página 1 de 3")).toBeInTheDocument();
    expect(screen.getByText("120 linhas")).toBeInTheDocument();
    expect(previous()).toHaveAttribute("aria-disabled", "true");
    await userEvent.selectOptions(typeFilter(), "Cliente sem correspondência");
    await screen.findByText("Página 1 de 3");
    await userEvent.click(next());

    expect(await screen.findByText("Página 2 de 3")).toBeInTheDocument();
    expect(await screen.findByRole("row", { name: /200/ })).toBeInTheDocument();
    expect(queries.at(-1)).toEqual({ type: "customer_unmatched", page: "2" });
    expect(previous()).not.toHaveAttribute("aria-disabled");
    await userEvent.click(next());
    expect(await screen.findByText("Página 3 de 3")).toBeInTheDocument();
    expect(next()).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(next());
    expect(queries.at(-1)).toEqual({ type: "customer_unmatched", page: "3" });
    await userEvent.click(previous());
    expect(await screen.findByText("Página 2 de 3")).toBeInTheDocument();
  });

  it("returns to the first page when a filter changes", async () => {
    const { queries } = serve((query) =>
      HttpResponse.json(
        issuesFixture([pendingLine], { page: Number(query.page), total: 120 }),
      ),
    );
    renderPage();
    await linesTable();
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await screen.findByText("Página 2 de 3");

    await userEvent.selectOptions(fileFilter(), ORDERS_FILE);

    expect(await screen.findByText("Página 1 de 3")).toBeInTheDocument();
    expect(queries.at(-1)).toEqual({ file: ORDERS_FILE, page: "1" });
  });

  it("shows loading and none of the previous lines while a new filter loads", async () => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    serve(async (query) => {
      if (query.type === "customer_unmatched") {
        await held;
        return HttpResponse.json(issuesFixture([pendingLine]));
      }
      return HttpResponse.json(issuesFixture([correctedLine]));
    });
    renderPage();
    const first = await linesTable();
    expect(
      within(first).getByRole("row", { name: /Data em outro formato/ }),
    ).toBeInTheDocument();

    await userEvent.selectOptions(typeFilter(), "Cliente sem correspondência");

    expect(await screen.findByText("Carregando…")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Data em outro formato", { selector: "td" }),
    ).not.toBeInTheDocument();
    release();
    expect(
      await screen.findByRole("row", { name: /8\.231/ }),
    ).toBeInTheDocument();
  });

  it.each(["{Enter}", " "])(
    "keeps focus on the lines heading when the page changes with %j",
    async (key) => {
      serve((query) =>
        HttpResponse.json(
          issuesFixture(
            [{ ...pendingLine, sourceLine: Number(query.page) * 100 }],
            { page: Number(query.page), total: 120 },
          ),
        ),
      );
      renderPage();
      await linesTable();
      const heading = screen.getByRole("heading", {
        level: 2,
        name: "Linhas afetadas",
      });

      screen.getByRole("button", { name: "Próxima" }).focus();
      await userEvent.keyboard(key);

      expect(await screen.findByText("Página 2 de 3")).toBeInTheDocument();
      expect(heading).toHaveFocus();
      screen.getByRole("button", { name: "Anterior" }).focus();
      await userEvent.keyboard(key);
      expect(await screen.findByText("Página 1 de 3")).toBeInTheDocument();
      expect(heading).toHaveFocus();
    },
  );

  it("offers the first page when a later page comes back empty", async () => {
    const { queries } = serve((query) =>
      HttpResponse.json(
        query.page === "2"
          ? issuesFixture([], { page: 2, total: 40 })
          : issuesFixture([pendingLine], { total: 120 }),
      ),
    );
    renderPage();
    await linesTable();
    await userEvent.selectOptions(fileFilter(), ORDERS_FILE);
    await screen.findByText("Página 1 de 3");
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));

    expect(
      await screen.findByText("Esta página não tem mais linhas."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Nenhuma linha com esses filtros."),
    ).not.toBeInTheDocument();
    const requested = queries.length;
    await userEvent.click(
      screen.getByRole("button", { name: "Voltar à primeira página" }),
    );

    expect(await screen.findByText("Página 1 de 3")).toBeInTheDocument();
    await waitFor(() => expect(queries.length).toBeGreaterThan(requested));
    expect(queries.at(-1)).toEqual({ file: ORDERS_FILE, page: "1" });
  });

  it("shows both of two identical entries", async () => {
    const errors = vi.spyOn(console, "error");
    serve(() =>
      HttpResponse.json(issuesFixture([pendingLine, { ...pendingLine }])),
    );
    renderPage();

    const table = await linesTable();

    expect(within(table).getAllByRole("row", { name: /8\.231/ })).toHaveLength(
      2,
    );
    expect(errors.mock.calls.map((call) => String(call[0]))).not.toContainEqual(
      expect.stringContaining("same key"),
    );
    errors.mockRestore();
  });

  it("says when the filters match no line", async () => {
    serve((query) =>
      HttpResponse.json(
        issuesFixture(query.file === TITLES_FILE ? [] : [correctedLine]),
      ),
    );
    renderPage();
    await linesTable();

    await userEvent.selectOptions(fileFilter(), TITLES_FILE);

    expect(
      await screen.findByText("Nenhuma linha com esses filtros."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("HistoryImportPage failures and sample data", () => {
  it.each([
    ["a server error", () => HttpResponse.json({}, { status: 500 })],
    ["an invalid body", () => HttpResponse.json({ run: "yesterday" })],
  ])(
    "shows the summary error for %s and recovers on retry",
    async (_name, fail) => {
      let failing = true;
      server.use(
        http.get(reportUrl, () =>
          failing ? fail() : HttpResponse.json(reportFixture),
        ),
        http.get(issuesUrl, () =>
          HttpResponse.json(issuesFixture([pendingLine])),
        ),
      );
      renderPage();

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Não foi possível carregar os dados.");
      expect(screen.queryByText("15.359")).not.toBeInTheDocument();
      expect(screen.queryByText("0")).not.toBeInTheDocument();
      expect(screen.queryByText(notice)).not.toBeInTheDocument();
      failing = false;
      await userEvent.click(
        within(alert).getByRole("button", { name: "Tentar novamente" }),
      );

      expect(
        await screen.findByRole("region", { name: ORDERS_FILE }),
      ).toBeInTheDocument();
    },
  );

  it.each([
    ["a server error", () => HttpResponse.json({}, { status: 500 })],
    ["an invalid body", () => HttpResponse.json({ items: "none" })],
  ])(
    "shows the list error for %s without lines and recovers on retry",
    async (_name, fail) => {
      let failing = true;
      serve(() =>
        failing ? fail() : HttpResponse.json(issuesFixture([pendingLine])),
      );
      renderPage();

      const alert = await screen.findByRole("alert");
      expect(
        screen.getByRole("region", { name: ORDERS_FILE }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      failing = false;
      await userEvent.click(
        within(alert).getByRole("button", { name: "Tentar novamente" }),
      );

      expect(
        await screen.findByRole("row", { name: /8\.231/ }),
      ).toBeInTheDocument();
    },
  );

  it("shows labelled sample data without calling the API", async () => {
    mode.source = "example";
    const requests: string[] = [];
    const listener = ({ request }: { request: Request }) => {
      requests.push(request.url);
    };
    server.events.on("request:start", listener);
    try {
      renderPage();

      expect(await screen.findByText(notice)).toBeInTheDocument();
      expect(
        await screen.findByRole("region", { name: "exemplo-pedidos.xlsx" }),
      ).toBeInTheDocument();
      expect(await linesTable()).toBeInTheDocument();
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", listener);
    }
  });
});

describe("HistoryImportPage summary and list from the same load", () => {
  const refreshing = "Uma carga nova terminou. Atualizando…";

  /** Serves report runs in turn (the last one repeats) and list runs alike. */
  function serveRuns(
    reportRuns: number[],
    listRuns: (number | null)[],
    holdSecondReport?: Promise<void>,
  ) {
    const reads = { reports: 0, lists: 0 };
    server.use(
      http.get(reportUrl, async () => {
        const id = reportRuns[Math.min(reads.reports, reportRuns.length - 1)];
        reads.reports += 1;
        if (reads.reports === 2 && holdSecondReport) await holdSecondReport;
        return HttpResponse.json({
          ...reportFixture,
          run: { ...reportFixture.run!, id },
        });
      }),
      http.get(issuesUrl, () => {
        const id = listRuns[Math.min(reads.lists, listRuns.length - 1)];
        reads.lists += 1;
        return HttpResponse.json(
          issuesFixture([pendingLine], {
            run: id === null ? null : { id, generation: "b".repeat(64) },
          }),
        );
      }),
    );
    return reads;
  }

  it("reads nothing extra when the list belongs to the summary's load", async () => {
    const reads = serveRuns([7], [7]);
    renderPage();
    await linesTable();
    // Proves an extra read never starts; no condition can wait for an absence.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(reads).toEqual({ reports: 1, lists: 1 });
    expect(screen.queryByText(refreshing)).not.toBeInTheDocument();
  });

  it.each([8, null])(
    "reads the summary again at most once when the list says run %s",
    async (listRun) => {
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      const reads = serveRuns([7], [listRun], held);
      renderPage();
      expect(await screen.findByText(refreshing)).toHaveAttribute(
        "role",
        "status",
      );
      release();
      await waitFor(() =>
        expect(screen.queryByText(refreshing)).not.toBeInTheDocument(),
      );
      // Proves an extra read never starts; no condition can wait for an absence.
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(reads.reports).toBe(2);
      expect(reads.lists).toBe(1);
    },
  );

  it("reads the list again for the newer load the summary now shows", async () => {
    const reads = serveRuns([7, 8], [8]);
    renderPage();
    await waitFor(() => expect(reads).toEqual({ reports: 2, lists: 2 }));
    await linesTable();
    // Proves an extra read never starts; no condition can wait for an absence.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(reads).toEqual({ reports: 2, lists: 2 });
    expect(screen.queryByText(refreshing)).not.toBeInTheDocument();
  });
});
