import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import {
  contractTriage,
  contractTriageId,
  discardUrl,
  proposal,
  proposalId,
  proposalUrl,
} from "@/features/document-triage/__tests__/contract-proposal-fixtures";
import { triageUrl } from "@/features/document-triage/__tests__/triage-fixtures";
import { server } from "@/shared/testing/msw/server";

import { main, recordRequests, renderPortal } from "../testing/portal-harness";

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

const path = `/triagem/${contractTriageId}/contrato?proposta=${proposalId}`;
afterEach(() => sessionStorage.clear());

async function open() {
  server.use(
    http.get(proposalUrl, () => HttpResponse.json({ proposal })),
    http.get(`${triageUrl}/${contractTriageId}`, () =>
      HttpResponse.json(contractTriage),
    ),
  );
  const rendered = renderPortal("MANAGER", path);
  await main().findByRole("button", { name: "Descartar" });
  return rendered;
}

it("asks before discarding and returns with a notice", async () => {
  server.use(
    http.post(discardUrl, () => new HttpResponse(null, { status: 204 })),
  );
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    const { router } = await open();
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Descartar" }));
    expect(
      main().getByText(
        "Descartar a proposta? Não será possível propor de novo a partir deste PDF.",
      ),
    ).toBeInTheDocument();
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(0);
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar descarte" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/triagem/${contractTriageId}`,
      ),
    );
    expect(
      await main().findByText(
        "Proposta descartada. Nenhum contrato foi salvo.",
      ),
    ).toBeInTheDocument();
    expect(
      main().getByText(
        "O resultado é uma sugestão da IA. A triagem, por si só, não grava pedido, contrato ou cliente.",
      ),
    ).toHaveAttribute("role", "note");
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(1);
  } finally {
    recorder.stop();
  }
});

it("cancels without a request and keeps values", async () => {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    await open();
    const money = main().getByLabelText("Volume mínimo mensal (R$)");
    await userEvent.setup().clear(money);
    await userEvent.setup().type(money, "35.000,00");
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Descartar" }));
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Cancelar" }));
    expect(main().getByLabelText("Volume mínimo mensal (R$)")).toHaveValue(
      "35.000,00",
    );
    expect(
      main().queryByRole("button", { name: "Confirmar descarte" }),
    ).not.toBeInTheDocument();
    expect(
      main().getByRole("button", { name: "Confirmar e salvar" }),
    ).toBeInTheDocument();
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(0);
  } finally {
    recorder.stop();
  }
});

it("moves focus to the discard question by keyboard and back on cancel", async () => {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    await open();
    const user = userEvent.setup();
    const discard = main().getByRole("button", { name: "Descartar" });
    discard.focus();
    await user.keyboard("{Enter}");

    const question = main().getByRole("group", {
      name: "Descartar a proposta? Não será possível propor de novo a partir deste PDF.",
    });
    expect(question).toBeInTheDocument();
    expect(document.activeElement).toBe(
      main().getByRole("button", { name: "Confirmar descarte" }),
    );

    await user.tab();
    expect(document.activeElement).toBe(
      main().getByRole("button", { name: "Cancelar" }),
    );
    await user.keyboard("{Enter}");

    expect(
      main().queryByRole("button", { name: "Confirmar descarte" }),
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(
      main().getByRole("button", { name: "Descartar" }),
    );
    await recorder.settled();
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toEqual([]);
  } finally {
    recorder.stop();
  }
});

it("keeps the form on a failed discard", async () => {
  server.use(
    http.post(discardUrl, () => new HttpResponse(null, { status: 500 })),
  );
  await open();
  await userEvent
    .setup()
    .click(main().getByRole("button", { name: "Descartar" }));
  await userEvent
    .setup()
    .click(main().getByRole("button", { name: "Confirmar descarte" }));
  expect(
    await main().findByText("Não foi possível descartar. Tente de novo."),
  ).toBeInTheDocument();
  expect(
    main().getByRole("button", { name: "Confirmar e salvar" }),
  ).toBeInTheDocument();
});

it("rereads a proposal decided before discard", async () => {
  let decided = false;
  server.use(
    http.get(proposalUrl, () =>
      HttpResponse.json({
        proposal: { ...proposal, status: decided ? "confirmed" : "pending" },
      }),
    ),
    http.post(discardUrl, () => {
      decided = true;
      return new HttpResponse(null, { status: 409 });
    }),
  );
  renderPortal("MANAGER", path);
  await userEvent
    .setup()
    .click(await main().findByRole("button", { name: "Descartar" }));
  await userEvent
    .setup()
    .click(main().getByRole("button", { name: "Confirmar descarte" }));
  expect(
    await main().findByText("Esta proposta já foi confirmada."),
  ).toBeInTheDocument();
  expect(
    main().queryByText("Não foi possível descartar. Tente de novo."),
  ).not.toBeInTheDocument();
});

it("shows the proposal as discarded when the manager goes back after discarding", async () => {
  server.use(
    http.post(discardUrl, () => new HttpResponse(null, { status: 204 })),
  );
  const { router } = await open();
  server.use(
    http.get(proposalUrl, () =>
      HttpResponse.json({ proposal: { ...proposal, status: "discarded" } }),
    ),
  );
  const user = userEvent.setup();
  await user.click(main().getByRole("button", { name: "Descartar" }));
  await user.click(main().getByRole("button", { name: "Confirmar descarte" }));
  await vi.waitFor(() =>
    expect(router.state.location.pathname).toBe(`/triagem/${contractTriageId}`),
  );

  await router.navigate(-1);

  await vi.waitFor(() =>
    expect(
      main().getByText("Esta proposta foi descartada."),
    ).toBeInTheDocument(),
  );
  expect(
    main().queryByRole("button", { name: "Confirmar e salvar" }),
  ).not.toBeInTheDocument();
});
