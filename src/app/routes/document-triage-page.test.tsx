import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
  createMemoryRouter,
  RouterProvider,
  useParams,
} from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  apiOrigin,
  orderResult,
  triageUrl,
} from "@/features/document-triage/__tests__/triage-fixtures";
import { orderPdf } from "@/features/document-triage/__tests__/upload-files";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { DocumentTriagePage } from "./document-triage-page";

const mode = vi.hoisted(() => ({ source: "example" as "api" | "example" }));

// The minimum scan time is covered in upload-form-hold.test.tsx.
vi.mock("@/features/document-triage/lib/scan-duration", () => ({
  SCAN_DURATION_MS: 0,
}));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_TRIAGE_SOURCE() {
        return mode.source;
      },
    },
  };
});

const notice =
  "O resultado é uma sugestão da IA. A triagem, por si só, não grava pedido, contrato ou cliente.";
const sampleNotice =
  "Demonstração: o arquivo escolhido não é enviado nem lido; o resultado é sempre o mesmo exemplo.";

let requests: string[];
const record = ({ request }: { request: Request }) => {
  requests.push(request.url);
};

beforeEach(() => {
  requests = [];
  server.events.on("request:start", record);
  server.use(
    http.get(triageUrl, () =>
      HttpResponse.json({ items: [], page: 1, totalPages: 0 }),
    ),
  );
});

afterEach(() => {
  server.events.removeListener("request:start", record);
  mode.source = "example";
});

function ResultStub() {
  return <p>result of {useParams().id}</p>;
}

function renderPage() {
  const client = createApiClient({ baseUrl: apiOrigin });
  const router = createMemoryRouter(
    [
      { path: "/triagem", element: <DocumentTriagePage /> },
      { path: "/triagem/:id", element: <ResultStub /> },
    ],
    { initialEntries: ["/triagem"] },
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <PortalClientsContext
        value={{ publicClient: client, protectedClient: client }}
      >
        <RouterProvider router={router} />
      </PortalClientsContext>
    </QueryClientProvider>,
  );
  return { router, user: userEvent.setup() };
}

async function send(user: ReturnType<typeof userEvent.setup>) {
  await user.upload(screen.getByLabelText("Documento em PDF"), orderPdf());
  await user.click(screen.getByRole("button", { name: "Enviar" }));
}

describe("triage page", () => {
  it("shows the title, the fixed AI notice and the sample notice", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Triagem" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Documentos · leitura assistida")).toBeVisible();
    expect(
      screen.getByText(
        "Envie um PDF e veja que tipo de documento é, de qual cliente e como a IA chegou à conclusão.",
      ),
    ).toBeVisible();
    expect(screen.getByText(notice)).toHaveAttribute("role", "note");
    expect(screen.getByText(sampleNotice)).toBeInTheDocument();
  });

  it("opens the sample result without sending any request", async () => {
    const { router, user } = renderPage();

    await send(user);

    expect(
      await screen.findByText(/^result of /, undefined, { timeout: 3_000 }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toMatch(
      /^\/triagem\/[0-9a-f-]{36}$/,
    );
    expect(requests).toEqual([]);
  });

  it("opens the real result of an upload", async () => {
    mode.source = "api";
    server.use(
      http.post(triageUrl, () =>
        HttpResponse.json(orderResult, { status: 201 }),
      ),
    );
    const { router, user } = renderPage();
    expect(screen.queryByText(sampleNotice)).not.toBeInTheDocument();

    await send(user);

    await screen.findByText(`result of ${orderResult.id}`);
    expect(router.state.location.pathname).toBe(`/triagem/${orderResult.id}`);
    expect(screen.queryByText(sampleNotice)).not.toBeInTheDocument();
  });

  it("never falls back to samples when the API fails", async () => {
    mode.source = "api";
    server.use(
      http.post(triageUrl, () =>
        HttpResponse.json({ title: "Broken" }, { status: 500 }),
      ),
    );
    const { router, user } = renderPage();

    await send(user);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/triagem");
    expect(screen.queryByText(sampleNotice)).not.toBeInTheDocument();
    expect(screen.queryByText(/Construtora Maracatu/)).not.toBeInTheDocument();
  });
});
