import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { stubFileSaving } from "@/features/document-triage/__tests__/object-url";
import {
  apiOrigin,
  orderResult,
  triageId,
  triageList,
  triageUrl,
} from "@/features/document-triage/__tests__/triage-fixtures";
import { orderPdf } from "@/features/document-triage/__tests__/upload-files";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen, openAccount } from "@/shared/testing/portal-shell";

import { portalRoutes } from "../router";
import { endRejectedSession } from "./end-rejected-session";
import { PortalClientsContext } from "./portal-clients";

beforeEach(keepPortalMenuOpen);
afterEach(() => localStorage.clear());

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return { env: { ...actual.env, VITE_TRIAGE_SOURCE: "api" } };
});

const fileUrl = `${triageUrl}/${triageId}/file`;

let saving: ReturnType<typeof stubFileSaving>;

beforeEach(() => {
  saving = stubFileSaving();
  server.use(
    http.get(triageUrl, () => HttpResponse.json(triageList)),
    http.post(
      `${apiOrigin}/api/v1/auth/logout`,
      () => new HttpResponse(null, { status: 204 }),
    ),
  );
});

afterEach(() => {
  saving.restore();
  sessionStorage.clear();
});

// An answer that only leaves the server when the test lets it.
function holdAnswer(
  method: typeof http.get,
  url: string,
  answer: () => Response,
) {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  const state = { received: false, answered: false };
  server.use(
    method(url, async () => {
      state.received = true;
      await pending;
      state.answered = true;
      return answer();
    }),
  );
  return {
    state,
    async releaseAndSettle() {
      release();
      await vi.waitFor(() => expect(state.answered).toBe(true));
      // Let the client read the body and run whatever would follow; the test
      // then proves nothing crossed, an absence no condition can wait for.
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    },
  };
}

function renderPortal() {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryKey, {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    email: "patricia@example.test",
    role: "SELLER",
  });
  writeSessionToken("token");
  const router = createMemoryRouter(portalRoutes, {
    initialEntries: ["/triagem"],
  });
  // As in providers.tsx: a rejected protected request ends the session.
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
      onUnauthorized: () =>
        endRejectedSession({ queryClient, navigate: router.navigate }),
    }),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return { router, queryClient, user: userEvent.setup() };
}

type Portal = ReturnType<typeof renderPortal>;

const endings = {
  "the person signs out": async ({ user }: Portal) => {
    await user.click(await openAccount());
  },
  "a protected request is rejected": async ({ queryClient }: Portal) => {
    server.use(
      http.get(triageUrl, () =>
        HttpResponse.json({ title: "Unauthorized" }, { status: 401 }),
      ),
    );
    await act(() =>
      queryClient.refetchQueries({ queryKey: ["document-triage"] }),
    );
  },
};

async function expectNothingCrossed({ router, queryClient }: Portal) {
  expect(router.state.location.pathname).toBe("/entrar");
  expect(
    queryClient.getQueryCache().findAll({ queryKey: ["document-triage"] }),
  ).toEqual([]);
  expect(
    queryClient
      .getMutationCache()
      .getAll()
      .map((mutation) => mutation.state.data)
      .filter(Boolean),
  ).toEqual([]);
  expect(saving.createObjectURL).not.toHaveBeenCalled();
  expect(saving.clicks).toEqual([]);
}

describe.each(Object.entries(endings))("when %s", (_label, endSession) => {
  it("a pending upload leaves nothing behind", async () => {
    const upload = holdAnswer(http.post, triageUrl, () =>
      HttpResponse.json(orderResult, { status: 201 }),
    );
    const portal = renderPortal();
    await screen.findByText(orderResult.fileName);
    await portal.user.upload(
      screen.getByLabelText("Documento em PDF"),
      orderPdf(),
    );
    await portal.user.click(screen.getByRole("button", { name: "Enviar" }));
    await vi.waitFor(() => expect(upload.state.received).toBe(true));

    await endSession(portal);
    await screen.findByRole("heading", { name: "Entrar" });
    await upload.releaseAndSettle();

    await expectNothingCrossed(portal);
  });

  it("a pending download saves nothing", async () => {
    const download = holdAnswer(
      http.get,
      fileUrl,
      () =>
        new HttpResponse("%PDF-1.4", {
          headers: { "Content-Type": "application/pdf" },
        }),
    );
    const portal = renderPortal();
    await portal.user.click(
      await screen.findByRole("button", {
        name: `Baixar PDF: ${orderResult.fileName}`,
      }),
    );
    await vi.waitFor(() => expect(download.state.received).toBe(true));

    await endSession(portal);
    await screen.findByRole("heading", { name: "Entrar" });
    await download.releaseAndSettle();

    await expectNothingCrossed(portal);
  });
});
