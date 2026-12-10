import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { stubFileSaving } from "@/features/document-triage/__tests__/object-url";
import {
  apiOrigin,
  forwardedListItem,
  forwardsUrl,
} from "@/features/document-triage/__tests__/triage-fixtures";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen } from "@/shared/testing/portal-shell";

import type { PortalRole } from "../navigation";
import { portalRoutes } from "../router";
import { PortalClientsContext } from "../session/portal-clients";

beforeEach(keepPortalMenuOpen);
afterEach(() => localStorage.clear());

const mode = vi.hoisted(() => ({ source: "api" as "api" | "example" }));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_TRIAGE_SOURCE() {
        return mode.source;
      },
      VITE_ORDERS_SOURCE: "example",
      VITE_CUSTOMER_LOOKUP_SOURCE: "example",
    },
  };
});

const path = "/documentos-encaminhados";
const expiredItem = {
  ...forwardedListItem,
  documentId: "5b2f7d3e-9a4c-4c8b-8e63-2d1f9b8a4c32",
  fileName: "apagado",
  summary: null,
  forwardedBy: { role: "MANAGER" },
  fileAvailable: false,
};
const availableName = forwardedListItem.fileName;

let requests: URL[];

beforeEach(() => {
  requests = [];
  server.use(
    http.get(forwardsUrl, ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json({
        items: [forwardedListItem, expiredItem],
        page: 1,
        totalPages: 1,
      });
    }),
  );
});

afterEach(() => {
  sessionStorage.clear();
  mode.source = "api";
});

function renderPortal(role: PortalRole, at = path) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  queryClient.setQueryData(sessionQueryKey, {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    email: "pessoa@example.test",
    role,
  });
  writeSessionToken("token");
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  };
  const router = createMemoryRouter(portalRoutes, { initialEntries: [at] });
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return router;
}

const main = () => within(screen.getByRole("main"));
const boxes = () => requests.map((url) => url.searchParams.get("box"));

describe("forwarded documents page", () => {
  it("shows finance only what was received, with the PDF while it exists", async () => {
    renderPortal("FINANCE");

    expect(
      await main().findByRole("heading", {
        level: 1,
        name: "Documentos encaminhados",
      }),
    ).toBeVisible();
    expect(await main().findByText(availableName)).toBeVisible();
    expect(main().getByRole("tab", { name: "Recebidos" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      main().queryByRole("tab", { name: "Enviados por mim" }),
    ).not.toBeInTheDocument();
    expect(boxes()).toEqual(["received"]);
    expect(requests[0].searchParams.get("page")).toBe("1");
    const list = within(main().getByRole("table"));
    expect(list.getByText("Enviado por Vendedor")).toBeVisible();
    expect(list.getAllByText("Financeiro")).toHaveLength(2);
    expect(
      list.getByText(/Comprovante de pagamento de boleto\./),
    ).toBeVisible();
    expect(
      main().getByRole("button", { name: `Baixar PDF: ${availableName}` }),
    ).toBeEnabled();
  });

  it("shows a seller only what was sent and never asks for the received box", async () => {
    renderPortal("SELLER");

    await main().findByText(availableName);

    expect(
      main().getByRole("tab", { name: "Enviados por mim" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(
      main().queryByRole("tab", { name: "Recebidos" }),
    ).not.toBeInTheDocument();
    expect(boxes()).toEqual(["sent"]);
  });

  it("gives a manager both lists, starting with what was received", async () => {
    renderPortal("MANAGER");
    const user = userEvent.setup();

    await main().findByText(availableName);
    expect(boxes()).toEqual(["received"]);
    await user.click(main().getByRole("tab", { name: "Enviados por mim" }));

    await vi.waitFor(() => expect(boxes()).toEqual(["received", "sent"]));
    expect(
      main().getByRole("tab", { name: "Enviados por mim" }),
    ).toHaveAttribute("aria-selected", "true");
  });

  it("says an expired PDF is gone and offers no download for it", async () => {
    renderPortal("FINANCE");

    await main().findByText(availableName);

    expect(
      main().getByText("PDF indisponível: apagado depois de 90 dias."),
    ).toBeVisible();
    expect(main().getAllByRole("button", { name: /Baixar PDF/ })).toHaveLength(
      1,
    );
    expect(main().getByText("Resumo indisponível.")).toBeVisible();
    expect(main().getByText("Enviado por Gerente")).toBeVisible();
  });

  it("shows at most three lines of a summary", async () => {
    server.use(
      http.get(forwardsUrl, () =>
        HttpResponse.json({
          items: [
            {
              ...forwardedListItem,
              summary: "Linha 1\nLinha 2\nLinha 3\nLinha 4\nLinha 5",
            },
          ],
          page: 1,
          totalPages: 1,
        }),
      ),
    );
    renderPortal("FINANCE");

    const row = (await main().findByText(availableName)).closest("tr");
    expect(row).toHaveTextContent("Linha 3");
    expect(row).not.toHaveTextContent("Linha 4");
  });

  it("saves the PDF of an available forward", async () => {
    const saving = stubFileSaving();
    server.use(
      http.get(
        `${forwardsUrl}/${forwardedListItem.documentId}/file`,
        () =>
          new HttpResponse("%PDF-1.4", {
            headers: { "Content-Type": "application/pdf" },
          }),
      ),
    );
    renderPortal("FINANCE");
    const user = userEvent.setup();

    await user.click(
      await main().findByRole("button", {
        name: `Baixar PDF: ${availableName}`,
      }),
    );

    await vi.waitFor(() => expect(saving.clicks).toHaveLength(1));
    expect(saving.clicks[0].download).toBe(availableName);
    saving.restore();
  });

  it.each([
    [410, "PDF indisponível: apagado depois de 90 dias."],
    [404, "Documento não encontrado."],
    [500, "Não foi possível baixar o PDF."],
  ])("explains a %s answer to the download", async (status, text) => {
    server.use(
      http.get(`${forwardsUrl}/${forwardedListItem.documentId}/file`, () =>
        HttpResponse.json({ type: "about:blank" }, { status }),
      ),
    );
    renderPortal("FINANCE");
    const user = userEvent.setup();

    await user.click(
      await main().findByRole("button", {
        name: `Baixar PDF: ${availableName}`,
      }),
    );

    const row = (await main().findByText(availableName)).closest("tr");
    expect(await within(row!).findByText(text)).toBeVisible();
  });

  it("drops the download button once the API says the PDF is gone", async () => {
    let purged = false;
    server.use(
      http.get(forwardsUrl, ({ request }) => {
        requests.push(new URL(request.url));
        return HttpResponse.json({
          items: [
            purged
              ? { ...forwardedListItem, fileAvailable: false }
              : forwardedListItem,
          ],
          page: 1,
          totalPages: 1,
        });
      }),
      http.get(`${forwardsUrl}/${forwardedListItem.documentId}/file`, () => {
        purged = true;
        return HttpResponse.json({ type: "about:blank" }, { status: 410 });
      }),
    );
    renderPortal("FINANCE");
    const user = userEvent.setup();

    await user.click(
      await main().findByRole("button", {
        name: `Baixar PDF: ${availableName}`,
      }),
    );

    const row = (await main().findByText(availableName)).closest("tr");
    await vi.waitFor(() =>
      expect(
        within(row!).queryByRole("button", { name: /Baixar PDF/ }),
      ).not.toBeInTheDocument(),
    );
    expect(
      within(row!).getByText("PDF indisponível: apagado depois de 90 dias."),
    ).toBeVisible();
  });

  it("shows summaries and file names as literal text", async () => {
    server.use(
      http.get(forwardsUrl, () =>
        HttpResponse.json({
          items: [
            {
              ...forwardedListItem,
              summary: "<b>x</b> https://malicious.example",
            },
          ],
          page: 1,
          totalPages: 1,
        }),
      ),
    );
    renderPortal("FINANCE");

    expect(
      await main().findByText("<b>x</b> https://malicious.example"),
    ).toBeVisible();
    expect(main().queryAllByRole("link")).toHaveLength(0);
  });

  it("asks page 2 when there are more than twenty and keeps the controls", async () => {
    server.use(
      http.get(forwardsUrl, ({ request }) => {
        requests.push(new URL(request.url));
        const page = Number(new URL(request.url).searchParams.get("page"));
        return HttpResponse.json({
          items: [forwardedListItem],
          page,
          totalPages: 2,
        });
      }),
    );
    renderPortal("FINANCE");
    const user = userEvent.setup();

    await main().findByText("Página 1 de 2");
    await user.click(main().getByRole("button", { name: "Próxima" }));

    expect(await main().findByText("Página 2 de 2")).toBeVisible();
    expect(requests.map((url) => url.searchParams.get("page"))).toEqual([
      "1",
      "2",
    ]);
  });

  it("says nothing was forwarded yet", async () => {
    server.use(
      http.get(forwardsUrl, () =>
        HttpResponse.json({ items: [], page: 1, totalPages: 0 }),
      ),
    );
    renderPortal("FINANCE");

    expect(
      await main().findByText("Nenhum documento encaminhado."),
    ).toBeVisible();
  });

  it("shows an error with a retry when an item has no fileAvailable", async () => {
    const incomplete: Partial<typeof forwardedListItem> = {
      ...forwardedListItem,
    };
    delete incomplete.fileAvailable;
    let answers = 0;
    server.use(
      http.get(forwardsUrl, () => {
        answers += 1;
        return HttpResponse.json({
          items: answers === 1 ? [incomplete] : [forwardedListItem],
          page: 1,
          totalPages: 1,
        });
      }),
    );
    renderPortal("FINANCE");
    const user = userEvent.setup();

    expect(
      await main().findByText("Não foi possível carregar os dados."),
    ).toBeVisible();
    await user.click(main().getByRole("button", { name: "Tentar novamente" }));

    expect(await main().findByText(availableName)).toBeVisible();
  });

  it("denies the address to an admin, with no menu entry and no request", async () => {
    renderPortal("ADMIN");

    expect(
      await main().findByRole("heading", {
        name: "Você não tem acesso a esta página",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Documentos encaminhados" }),
    ).not.toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it("lists the entry in the menu of the three roles, and finance gets no triage", async () => {
    renderPortal("FINANCE", "/triagem");

    expect(
      await main().findByRole("heading", {
        name: "Você não tem acesso a esta página",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Documentos encaminhados" }),
    ).toHaveAttribute("href", path);
  });

  it("lists the received samples of the example source without any request", async () => {
    mode.source = "example";
    renderPortal("FINANCE");

    expect(
      await main().findByText("Aviso de débito - exemplo.pdf"),
    ).toBeVisible();
    expect(
      main().getByText("PDF indisponível: apagado depois de 90 dias."),
    ).toBeVisible();
    expect(requests).toHaveLength(0);
  });
});
