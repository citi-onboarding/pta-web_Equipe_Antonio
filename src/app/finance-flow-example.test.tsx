import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createExampleOrderSource } from "@/features/orders/api/order-source";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { writeSessionToken } from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { portalRoutes } from "./router";
import { PortalClientsContext } from "./session/portal-clients";

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      VITE_ORDERS_SOURCE: "example",
      VITE_CUSTOMER_LOOKUP_SOURCE: "example",
    },
  };
});

const waitingId = "1a3ae241-de8f-4973-8f2d-20e6ecebe002";

type Role = "SELLER" | "FINANCE";

/** One tab: the same query cache across renders, as the sample store lives in it. */
function openAs(cache: QueryClient, role: Role, path: string) {
  cache.setQueryData(sessionQueryKey, {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    email: "user@example.test",
    role,
  });
  writeSessionToken("session-token");
  const clients = {
    publicClient: createApiClient({ baseUrl: "http://localhost:3001" }),
    protectedClient: createApiClient({ baseUrl: "http://localhost:3001" }),
  };
  const router = createMemoryRouter(portalRoutes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={cache}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
}

/** A sample draft the sample limit blocks: R$ 10,00 available, R$ 20,00 ordered. */
async function blockedDraft(cache: QueryClient) {
  const seller = createExampleOrderSource(cache, "SELLER");
  const draft = await seller.createDraft("EX-C-9005", {
    companyName: "Elétrica Suape",
    availableCents: 1000,
  });
  await seller.replaceItems(draft.id, [
    { productCode: "EX-P-001", quantity: 2 },
  ]);
  await expect(
    seller.submit(draft.id, { reviewConfirmed: true }),
  ).rejects.toMatchObject({ status: 409 });
  return draft.id;
}

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("T19 the sample flow across roles", () => {
  it("forwards, queues, approves and rejects with no HTTP request", async () => {
    const requests: string[] = [];
    server.use(
      http.all("http://localhost:3001/*", ({ request }) => {
        requests.push(request.url);
        return HttpResponse.error();
      }),
    );
    const cache = createQueryClient();
    const id = await blockedDraft(cache);
    const user = userEvent.setup();

    // The seller forwards the blocked draft.
    const seller = openAs(cache, "SELLER", `/pedidos/${id}`);
    await user.click(
      await screen.findByRole("button", { name: "Encaminhar ao financeiro" }),
    );
    const field = await screen.findByRole("textbox", { name: "Justificativa" });
    await user.click(field);
    await user.paste("Cliente paga os títulos na sexta");
    await user.click(
      screen.getByRole("button", { name: "Enviar ao financeiro" }),
    );
    expect(
      await screen.findByText(
        "O financeiro vai aprovar ou recusar este pedido.",
      ),
    ).toBeVisible();
    seller.unmount();

    // Finance sees the seed orders and the forwarded draft, oldest first.
    const finance = openAs(cache, "FINANCE", "/fila-do-financeiro");
    await screen.findByText("Elétrica Suape");
    expect(
      screen.getByText("Dados de exemplo · estes pedidos não vêm do servidor."),
    ).toBeVisible();
    const [first, , third] = within(
      screen.getByRole("list", { name: "Pedidos aguardando o financeiro" }),
    ).getAllByRole("listitem");
    expect(first).toHaveTextContent("Elétrica Zimbro Ltda");
    expect(third).toHaveTextContent("Elétrica Suape");
    expect(third).toHaveTextContent("Cliente paga os títulos na sexta");
    expect(third).toHaveTextContent("R$ 10,00");
    expect(third).toHaveTextContent("R$ 20,00");

    await user.click(
      screen.getByRole("button", { name: "Aprovar pedido de Elétrica Suape" }),
    );
    await user.click(
      await screen.findByRole("textbox", { name: "Quem autorizou (opcional)" }),
    );
    await user.paste("Diretoria – Rafael");
    await user.click(
      screen.getByRole("button", { name: "Confirmar aprovação" }),
    );
    expect(
      await screen.findByText(/aprovado e enviado ao ERP · nº 70002/),
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByText("Elétrica Suape")).not.toBeInTheDocument(),
    );

    await user.click(
      screen.getByRole("button", {
        name: "Recusar pedido de Elétrica Zimbro Ltda",
      }),
    );
    await user.click(
      await screen.findByRole("textbox", { name: "Motivo da recusa" }),
    );
    await user.paste("Cliente com título vencido há 40 dias");
    await user.click(screen.getByRole("button", { name: "Confirmar recusa" }));
    expect(
      await screen.findByText("Pedido de Elétrica Zimbro Ltda recusado."),
    ).toBeVisible();
    expect(await screen.findByText("1 pedido aguardando")).toBeVisible();
    finance.unmount();

    // The seller finds both outcomes on the orders themselves.
    const rejected = openAs(cache, "SELLER", `/pedidos/${waitingId}`);
    expect(
      await screen.findByText(
        "Recusado pelo financeiro: Cliente com título vencido há 40 dias",
      ),
    ).toBeVisible();
    rejected.unmount();

    openAs(cache, "SELLER", `/pedidos/${id}`);
    const chip = await screen.findByText("Enviado ao ERP");
    expect(chip).toBeVisible();
    expect(
      screen.queryByText("O financeiro vai aprovar ou recusar este pedido."),
    ).not.toBeInTheDocument();
    // The layout reads the ERP sync status on its own; orders and the queue
    // must never touch the network in sample mode.
    expect(
      requests.filter((url) => /\/(orders|finance-queue)/.test(url)),
    ).toEqual([]);
  });
});
