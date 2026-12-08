import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import { createApiDocumentTriageSource } from "../api/document-triage-source";
import { TriageList } from "../components/triage-list";
import { apiOrigin, triageList, triageUrl } from "./triage-fixtures";

const [order] = triageList.items;

function item(suffix: string, change: Record<string, unknown>) {
  return { ...order, id: order.id.slice(0, -1) + suffix, ...change };
}

const unreadable = item("5", {
  fileName: "foto digitalizada.pdf",
  status: "unreadable",
  documentType: null,
  customer: null,
});
const failed = item("6", {
  fileName: "interrompido.pdf",
  status: "failed",
  documentType: null,
  customer: null,
});

let pages: string[];

beforeEach(() => {
  pages = [];
});

function answerList(answer: (page: number) => Response | Promise<Response>) {
  server.use(
    http.get(triageUrl, ({ request }) => {
      const page = new URL(request.url).searchParams.get("page") ?? "";
      pages.push(page);
      return answer(Number(page));
    }),
  );
}

function renderList() {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TriageList
          source={createApiDocumentTriageSource(
            createApiClient({ baseUrl: apiOrigin }),
          )}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

function list() {
  return within(screen.getByRole("region", { name: "Triagens anteriores" }));
}

describe("earlier triages", () => {
  it("says when there is none", async () => {
    answerList(() => HttpResponse.json({ items: [], page: 1, totalPages: 0 }));
    renderList();

    expect(
      await screen.findByText("Nenhuma triagem ainda."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows file, date, type, customer and named actions", async () => {
    answerList(() => HttpResponse.json(triageList));
    renderList();

    const [header, first] = await screen.findAllByRole("row");
    expect(
      within(header)
        .getAllByRole("columnheader")
        .map((column) => column.textContent),
    ).toEqual(["Arquivo", "Data", "Tipo", "Cliente", "Ações"]);
    const row = within(first);
    expect(row.getByText(order.fileName)).toBeInTheDocument();
    expect(row.getByText("01/12 às 22h30")).toBeInTheDocument();
    expect(row.getByText("Pedido")).toBeInTheDocument();
    expect(row.getByText("Construtora Maracatu (C0007)")).toBeInTheDocument();
    expect(
      row.getByRole("link", { name: `Ver resultado: ${order.fileName}` }),
    ).toHaveAttribute("href", `/triagem/${order.id}`);
    expect(
      row.getByRole("button", { name: `Baixar PDF: ${order.fileName}` }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Página/)).not.toBeInTheDocument();
  });

  it("labels unread and failed documents in text", async () => {
    answerList(() =>
      HttpResponse.json({
        items: [unreadable, failed],
        page: 1,
        totalPages: 1,
      }),
    );
    renderList();

    const [, ...rows] = await screen.findAllByRole("row");
    expect(rows[0]).toHaveTextContent("Não lido");
    expect(rows[0]).toHaveTextContent("Cliente não identificado");
    expect(rows[1]).toHaveTextContent("Falhou");
  });

  it("moves between pages", async () => {
    answerList((page) =>
      HttpResponse.json({
        items: [page === 2 ? failed : order],
        page,
        totalPages: 2,
      }),
    );
    const user = renderList();

    expect(await screen.findByText("Página 1 de 2")).toBeInTheDocument();
    expect(list().getByRole("button", { name: "Anterior" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await user.click(list().getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Página 2 de 2")).toBeInTheDocument();
    expect(screen.getByText(failed.fileName)).toBeInTheDocument();
    expect(list().getByRole("button", { name: "Próxima" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await user.click(list().getByRole("button", { name: "Anterior" }));
    expect(await screen.findByText("Página 1 de 2")).toBeInTheDocument();
    expect(pages.slice(0, 2)).toEqual(["1", "2"]);
  });

  it("keeps the page controls and keyboard focus while a page loads", async () => {
    answerList(async (page) => {
      if (page === 2) await delay("infinite");
      return HttpResponse.json({ ...triageList, totalPages: 2 });
    });
    const user = renderList();
    await screen.findByText("Página 1 de 2");
    const next = list().getByRole("button", { name: "Próxima" });

    next.focus();
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("status")).toHaveTextContent("Carregando…");
    expect(screen.queryByText(order.fileName)).not.toBeInTheDocument();
    expect(list().getByRole("button", { name: "Próxima" })).toBe(next);
    expect(next).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(pages).toEqual(["1", "2"]);
  });

  it("can go back from a page that no longer exists", async () => {
    answerList((page) =>
      HttpResponse.json(
        page === 1
          ? { ...triageList, totalPages: 2 }
          : { items: [], page, totalPages: 1 },
      ),
    );
    const user = renderList();
    await screen.findByText("Página 1 de 2");

    await user.click(list().getByRole("button", { name: "Próxima" }));
    await screen.findByText("Nenhuma triagem ainda.");
    await user.click(list().getByRole("button", { name: "Anterior" }));

    expect(await screen.findByText(order.fileName)).toBeInTheDocument();
  });

  it("announces loading", async () => {
    answerList(async () => {
      await delay("infinite");
      return HttpResponse.json(triageList);
    });
    renderList();

    expect(await screen.findByText("Carregando…")).toHaveAttribute(
      "role",
      "status",
    );
  });

  it("treats an invalid date as an error, without a retry loop", async () => {
    answerList(() =>
      HttpResponse.json({
        ...triageList,
        items: [{ ...order, createdAt: "ontem" }],
      }),
    );
    renderList();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar os dados.",
    );
    expect(screen.queryByText(order.fileName)).not.toBeInTheDocument();
    expect(pages).toHaveLength(1);
  });

  it("lets the person try again after a server failure", async () => {
    answerList(() => HttpResponse.json({ title: "Broken" }, { status: 500 }));
    const user = renderList();
    const retry = await screen.findByRole("button", {
      name: "Tentar novamente",
    });

    answerList(() => HttpResponse.json(triageList));
    await user.click(retry);

    expect(await screen.findByText(order.fileName)).toBeInTheDocument();
  });
});
