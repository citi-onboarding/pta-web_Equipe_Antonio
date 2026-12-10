import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  confirmUrl,
  confirmedContract,
  contractTriage,
  contractTriageId,
  proposal,
  proposalId,
  proposalUrl,
  proposeUrl,
} from "@/features/document-triage/__tests__/contract-proposal-fixtures";
import {
  apiOrigin,
  triageUrl,
} from "@/features/document-triage/__tests__/triage-fixtures";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen, openAccount } from "@/shared/testing/portal-shell";

import { main, renderPortal } from "../testing/portal-harness";

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_TRIAGE_SOURCE() {
        return "api";
      },
      get VITE_CONTRACTS_SOURCE() {
        return "api";
      },
    },
  };
});

beforeEach(keepPortalMenuOpen);

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

function holdAnswer(url: string, answer: () => Response) {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const state = { received: false, answered: false };
  server.use(
    http.post(url, async () => {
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
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    },
  };
}

async function signOut() {
  server.use(
    http.post(
      `${apiOrigin}/api/v1/auth/logout`,
      () => new HttpResponse(null, { status: 204 }),
    ),
  );
  await userEvent.setup().click(await openAccount());
  expect(
    await screen.findByRole("heading", { name: "Entrar" }),
  ).toBeInTheDocument();
}

it("does not open a proposal after sign-out while creation is pending", async () => {
  server.use(
    http.get(`${triageUrl}/${contractTriageId}`, () =>
      HttpResponse.json(contractTriage),
    ),
  );
  const held = holdAnswer(proposeUrl, () =>
    HttpResponse.json({ proposal }, { status: 201 }),
  );
  const { router } = renderPortal("MANAGER", `/triagem/${contractTriageId}`);
  await userEvent
    .setup()
    .click(await main().findByRole("button", { name: "Propor cadastro" }));
  await vi.waitFor(() => expect(held.state.received).toBe(true));
  await signOut();
  // The boundary would redirect a late navigation back to /entrar, so every
  // location after sign-out is recorded, not only the last one.
  const visited: string[] = [];
  const stop = router.subscribe((state) => {
    visited.push(state.location.pathname);
  });
  await held.releaseAndSettle();
  stop();
  expect(visited).toEqual([]);
  expect(router.state.location.pathname).toBe("/entrar");
});

it("does not open contracts after sign-out while confirmation is pending", async () => {
  server.use(http.get(proposalUrl, () => HttpResponse.json({ proposal })));
  const held = holdAnswer(confirmUrl, () =>
    HttpResponse.json(confirmedContract, { status: 201 }),
  );
  const { router } = renderPortal(
    "MANAGER",
    `/triagem/${contractTriageId}/contrato?proposta=${proposalId}`,
  );
  await userEvent
    .setup()
    .click(await main().findByRole("button", { name: "Confirmar e salvar" }));
  await vi.waitFor(() => expect(held.state.received).toBe(true));
  await signOut();
  // The boundary would redirect a late navigation back to /entrar, so every
  // location after sign-out is recorded, not only the last one.
  const visited: string[] = [];
  const stop = router.subscribe((state) => {
    visited.push(state.location.pathname);
  });
  await held.releaseAndSettle();
  stop();
  expect(visited).toEqual([]);
  expect(router.state.location.pathname).toBe("/entrar");
});

it("does not put the proposal back in the cache when the confirmation answers after sign-out", async () => {
  server.use(http.get(proposalUrl, () => HttpResponse.json({ proposal })));
  const held = holdAnswer(confirmUrl, () =>
    HttpResponse.json(confirmedContract, { status: 201 }),
  );
  const { queryClient } = renderPortal(
    "MANAGER",
    `/triagem/${contractTriageId}/contrato?proposta=${proposalId}`,
  );
  await userEvent
    .setup()
    .click(await main().findByRole("button", { name: "Confirmar e salvar" }));
  await vi.waitFor(() => expect(held.state.received).toBe(true));
  await signOut();

  await held.releaseAndSettle();

  expect(
    queryClient.getQueryData([
      "document-triage",
      "api",
      "contract-proposal",
      proposalId,
    ]),
  ).toBeUndefined();
});
