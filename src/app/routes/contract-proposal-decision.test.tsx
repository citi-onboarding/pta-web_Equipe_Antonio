import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  contractsQueryOptions,
  noticesQueryOptions,
} from "@/features/contracts/queries/contracts-queries";
import {
  confirmedContract,
  confirmUrl,
  contractTriage,
  contractTriageId,
  discardUrl,
  problem,
  proposal,
  proposalId,
  proposalUrl,
} from "@/features/document-triage/__tests__/contract-proposal-fixtures";
import {
  apiOrigin,
  triageUrl,
} from "@/features/document-triage/__tests__/triage-fixtures";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen, openAccount } from "@/shared/testing/portal-shell";

import { main, recordRequests, renderPortal } from "../testing/portal-harness";

const mode = vi.hoisted(() => ({
  noticesSource: "example" as "api" | "example",
}));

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
      get VITE_NOTICES_SOURCE() {
        return mode.noticesSource;
      },
    },
  };
});

const path = `/triagem/${contractTriageId}/contrato?proposta=${proposalId}`;
const triagePath = `/triagem/${contractTriageId}`;
const contractsUrl = `${apiOrigin}/api/v1/contracts`;
const noticesUrl = `${apiOrigin}/api/v1/notices`;

let recorder: ReturnType<typeof recordRequests>;

beforeEach(() => {
  mode.noticesSource = "example";
  keepPortalMenuOpen();
  server.use(
    http.get(`${triageUrl}/${contractTriageId}`, () =>
      HttpResponse.json(contractTriage),
    ),
    http.get(contractsUrl, () =>
      HttpResponse.json({ asOf: "2026-12-08", contracts: [] }),
    ),
  );
  recorder = recordRequests(["/api/v1/contract-proposals"]);
});

afterEach(() => {
  recorder.stop();
  sessionStorage.clear();
  localStorage.clear();
});

function posts() {
  return recorder.requests.filter((request) => request.method === "POST");
}

/** The proposal reads as pending until `decide` says what it became. */
function serveProposal() {
  let status = "pending";
  server.use(
    http.get(proposalUrl, () =>
      HttpResponse.json({ proposal: { ...proposal, status } }),
    ),
  );
  return {
    decide(next: "confirmed" | "discarded") {
      status = next;
    },
  };
}

async function open({ reactStrictMode = true } = {}) {
  const rendered = renderPortal("MANAGER", path, { reactStrictMode });
  await main().findByRole("button", { name: "Confirmar e salvar" });
  return rendered;
}

function confirm() {
  return userEvent
    .setup()
    .click(main().getByRole("button", { name: "Confirmar e salvar" }));
}

async function discard() {
  const user = userEvent.setup();
  await user.click(main().getByRole("button", { name: "Descartar" }));
  await user.click(main().getByRole("button", { name: "Confirmar descarte" }));
}

function holdAnswer(
  method: "get" | "post",
  url: string,
  answer: () => Response,
) {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const state = { received: false, answered: false };
  server.use(
    http[method](url, async () => {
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

function confirmed() {
  return HttpResponse.json(confirmedContract, { status: 201 });
}

it("opens the contract list after confirming under strict mode", async () => {
  serveProposal();
  server.use(http.post(confirmUrl, confirmed));
  const { router } = await open();

  await confirm();

  await vi.waitFor(() =>
    expect(router.state.location.pathname).toBe("/contratos"),
  );
  expect(posts()).toHaveLength(1);
});

it("returns to the triage result after discarding under strict mode", async () => {
  serveProposal();
  server.use(
    http.post(discardUrl, () => new HttpResponse(null, { status: 204 })),
  );
  const { router } = await open();

  await discard();

  await vi.waitFor(() =>
    expect(router.state.location.pathname).toBe(triagePath),
  );
  expect(
    await main().findByText("Proposta descartada. Nenhum contrato foi salvo."),
  ).toBeInTheDocument();
});

it.each([
  ["confirmed", "Esta proposta já foi confirmada."],
  ["discarded", "Esta proposta foi descartada."],
] as const)(
  "rereads a proposal %s elsewhere when confirming under strict mode",
  async (status, message) => {
    const served = serveProposal();
    server.use(
      http.post(confirmUrl, () => {
        served.decide(status);
        return HttpResponse.json(
          problem(409, "The proposal has already been decided."),
          { status: 409 },
        );
      }),
    );
    await open();

    await confirm();

    expect(await main().findByText(message)).toBeInTheDocument();
    expect(posts()).toHaveLength(1);
  },
);

it("keeps the typed values and explains a failed confirmation under strict mode", async () => {
  serveProposal();
  server.use(
    http.post(confirmUrl, () => new HttpResponse(null, { status: 500 })),
  );
  await open();
  const number = main().getByLabelText("Número do contrato");
  await userEvent.setup().clear(number);
  await userEvent.setup().type(number, "CF-EDITADO");

  await confirm();

  expect(
    await main().findByText(
      "Não foi possível confirmar. Confira a lista de contratos antes de tentar de novo.",
    ),
  ).toBeInTheDocument();
  expect(main().getByLabelText("Número do contrato")).toHaveValue("CF-EDITADO");
});

it("opens the contract list while the contract notices are still being read", async () => {
  mode.noticesSource = "api";
  serveProposal();
  server.use(
    http.post(confirmUrl, confirmed),
    http.get(noticesUrl, () =>
      HttpResponse.json({ asOf: "2026-12-08", notices: [] }),
    ),
  );
  const { router, queryClient } = await open({ reactStrictMode: false });
  await vi.waitFor(() =>
    expect(
      queryClient.getQueryState(["contracts", "api", "notices"])?.status,
    ).toBe("success"),
  );
  const held = holdAnswer("get", noticesUrl, () =>
    HttpResponse.json({ asOf: "2026-12-08", notices: [] }),
  );

  await confirm();

  await vi.waitFor(() => expect(held.state.received).toBe(true));
  await vi.waitFor(() =>
    expect(router.state.location.pathname).toBe("/contratos"),
  );
  expect(held.state.answered).toBe(false);
  await held.releaseAndSettle();
  expect(router.state.location.pathname).toBe("/contratos");
});

it("rereads a proposal decided elsewhere when discarding under strict mode", async () => {
  const served = serveProposal();
  server.use(
    http.post(discardUrl, () => {
      served.decide("confirmed");
      return new HttpResponse(null, { status: 409 });
    }),
  );
  await open();

  await discard();

  expect(
    await main().findByText("Esta proposta já foi confirmada."),
  ).toBeInTheDocument();
  expect(
    main().queryByText("Não foi possível descartar. Tente de novo."),
  ).not.toBeInTheDocument();
  expect(posts()).toHaveLength(1);
});

it("explains a failed discard and keeps the form under strict mode", async () => {
  serveProposal();
  server.use(
    http.post(discardUrl, () => new HttpResponse(null, { status: 500 })),
  );
  await open();

  await discard();

  expect(
    await main().findByText("Não foi possível descartar. Tente de novo."),
  ).toBeInTheDocument();
  expect(
    main().getByRole("button", { name: "Confirmar e salvar" }),
  ).toBeInTheDocument();
});

it("stays where the manager went when the confirmation answers later", async () => {
  serveProposal();
  const held = holdAnswer("post", confirmUrl, confirmed);
  const { router } = await open();
  await confirm();
  await vi.waitFor(() => expect(held.state.received).toBe(true));
  await userEvent
    .setup()
    .click(main().getByRole("link", { name: /Resultado da triagem$/ }));
  await vi.waitFor(() =>
    expect(router.state.location.pathname).toBe(triagePath),
  );
  const visited: string[] = [];
  const stop = router.subscribe((state) => {
    visited.push(state.location.pathname);
  });

  await held.releaseAndSettle();

  stop();
  expect(visited).not.toContain("/contratos");
  expect(router.state.location.pathname).toBe(triagePath);
  expect(posts()).toHaveLength(1);
});

it("marks the cached contracts stale when the confirmation answers after the manager left", async () => {
  serveProposal();
  const held = holdAnswer("post", confirmUrl, confirmed);
  const { router, queryClient } = await open();
  // The real keys of the contract list and of the contract notices, so the
  // test fails if either one leaves the family the hook invalidates.
  const listKey = contractsQueryOptions({
    kind: "api",
    getContracts: vi.fn(),
  }).queryKey;
  const noticesKey = noticesQueryOptions({
    kind: "api",
    getNotices: vi.fn(),
  }).queryKey;
  queryClient.setQueryData(listKey, { asOf: "2026-12-08", contracts: [] });
  queryClient.setQueryData(noticesKey, { asOf: "2026-12-08", notices: [] });
  await confirm();
  await vi.waitFor(() => expect(held.state.received).toBe(true));
  await userEvent
    .setup()
    .click(main().getByRole("link", { name: /Resultado da triagem$/ }));
  await vi.waitFor(() =>
    expect(router.state.location.pathname).toBe(triagePath),
  );

  await held.releaseAndSettle();

  expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(noticesKey)?.isInvalidated).toBe(true);
});

it("stays on sign-in when the confirmation answers after sign-out under strict mode", async () => {
  serveProposal();
  server.use(
    http.post(
      `${apiOrigin}/api/v1/auth/logout`,
      () => new HttpResponse(null, { status: 204 }),
    ),
  );
  const held = holdAnswer("post", confirmUrl, confirmed);
  const { router } = await open();
  await confirm();
  await vi.waitFor(() => expect(held.state.received).toBe(true));
  await userEvent.setup().click(await openAccount());
  expect(
    await screen.findByRole("heading", { name: "Entrar" }),
  ).toBeInTheDocument();
  // The boundary would redirect a late navigation back to /entrar, so every
  // location after sign-out is recorded, not only the last one.
  const visited: string[] = [];
  const stop = router.subscribe((state) => {
    visited.push(state.location.pathname);
  });

  await held.releaseAndSettle();

  stop();
  expect(visited).not.toContain("/contratos");
  expect(router.state.location.pathname).toBe("/entrar");
});
