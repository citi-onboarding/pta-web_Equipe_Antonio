import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import {
  sampleContractTriageId,
  sampleFlaggedContractTriageId,
} from "@/features/document-triage/lib/example-contract-proposals";
import { server } from "@/shared/testing/msw/server";

import { main, recordRequests, renderPortal } from "../testing/portal-harness";

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_TRIAGE_SOURCE() {
        return "example";
      },
      get VITE_CONTRACTS_SOURCE() {
        return "example";
      },
    },
  };
});

afterEach(() => sessionStorage.clear());

it("confirms the sample without HTTP and leaves the sample contract list unchanged", async () => {
  server.use(
    http.all("*", () => HttpResponse.json({ unwanted: true }, { status: 500 })),
  );
  const recorder = recordRequests([
    "/api/v1/document-triage",
    "/api/v1/contract-proposals",
    "/api/v1/contracts",
  ]);
  try {
    const { router } = renderPortal(
      "MANAGER",
      `/triagem/${sampleContractTriageId}`,
    );
    await userEvent
      .setup()
      .click(await main().findByRole("button", { name: "Propor cadastro" }));
    expect(
      await main().findByRole("heading", {
        name: "Conferir contrato proposto",
      }),
    ).toBeInTheDocument();
    const money = await main().findByLabelText("Volume mínimo mensal (R$)");
    const customer = main().getByLabelText("Código do cliente");
    await userEvent.setup().clear(customer);
    await userEvent.setup().type(customer, "EX-C-0000");
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    expect(
      await main().findByText("Cliente não encontrado no cadastro."),
    ).toBeInTheDocument();
    await userEvent.setup().clear(customer);
    await userEvent.setup().type(customer, "EX-C-9106");
    await userEvent.setup().clear(money);
    await userEvent.setup().type(money, "35.000,00");
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/contratos"),
    );
    expect(
      await main().findByText(
        "Contratos inventados · a lista real ainda não está ligada.",
      ),
    ).toBeInTheDocument();
    // Decision D2: the sample list does not gain the confirmed contract.
    expect(main().queryByText(/CF-2026-090/)).not.toBeInTheDocument();
    await router.navigate(`/triagem/${sampleContractTriageId}`);
    await userEvent
      .setup()
      .click(await main().findByRole("button", { name: "Propor cadastro" }));
    expect(
      await main().findByText(
        "Este PDF já teve uma proposta confirmada ou descartada.",
      ),
    ).toBeInTheDocument();
    expect(recorder.requests).toHaveLength(0);
  } finally {
    recorder.stop();
  }
});

it("warns on the second sample contract, which carries instructions", async () => {
  const { router } = renderPortal(
    "MANAGER",
    `/triagem/${sampleFlaggedContractTriageId}`,
  );
  await userEvent
    .setup()
    .click(await main().findByRole("button", { name: "Propor cadastro" }));
  expect(
    await main().findByText(/tinha instruções para o sistema/),
  ).toBeInTheDocument();
  expect(main().getByLabelText("Número do contrato")).toHaveValue(
    "CF-2026-091",
  );
  // Its excerpt is its own, not the first sample's.
  expect(
    main().getByLabelText("Número do contrato"),
  ).toHaveAccessibleDescription(expect.stringContaining("CF-2026-091"));
  expect(router.state.location.search).toContain("proposta=");
});
