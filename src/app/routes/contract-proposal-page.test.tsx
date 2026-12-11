import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  confirmUrl,
  contractTriageId,
  proposal,
  proposalId,
  emptyProposal,
} from "@/features/document-triage/__tests__/contract-proposal-fixtures";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen } from "@/shared/testing/portal-shell";

import { main, recordRequests, renderPortal } from "../testing/portal-harness";

const mode = vi.hoisted(() => ({ triage: "api" as "api" | "example" }));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_TRIAGE_SOURCE() {
        return mode.triage;
      },
    },
  };
});

const path = `/triagem/${contractTriageId}/contrato?proposta=${proposalId}`;
const url = `http://localhost:3001/api/v1/contract-proposals/${proposalId}`;

beforeEach(keepPortalMenuOpen);

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllEnvs();
});

it("shows the proposed fields and their excerpts to the manager", async () => {
  vi.stubEnv("TZ", "Pacific/Honolulu");
  server.use(http.get(url, () => HttpResponse.json({ proposal })));
  const { router } = renderPortal("MANAGER", path);

  expect(
    await main().findByRole("heading", {
      level: 1,
      name: "Conferir contrato proposto",
    }),
  ).toBeInTheDocument();
  // Each of the nine fields names the PDF as the source of its excerpt.
  expect(await main().findAllByText("Trecho do PDF")).toHaveLength(9);
  expect(router.state.location.pathname).toBe(
    `/triagem/${contractTriageId}/contrato`,
  );
  expect(await main().findByLabelText("Início da vigência")).toHaveValue(
    "2026-03-05",
  );
  expect(main().getByLabelText("Fim da vigência")).toHaveValue("2028-03-04");
  expect(
    main().getByText("Calculado a partir da vigência em meses"),
  ).toBeInTheDocument();
  expect(main().getByLabelText("Volume mínimo mensal (R$)")).toHaveValue(
    "30.000,00",
  );
  expect(main().getByLabelText("Número do contrato")).toHaveValue(
    "CF-2026-090",
  );
  expect(main().getByLabelText("Aviso prévio (dias)")).toHaveValue("45");
  // Each field is described by its own excerpt, so it reads beside the field.
  const { evidence } = proposal;
  for (const [field, excerpts] of [
    ["Número do contrato", [evidence.number]],
    ["Código do cliente", [evidence.customer]],
    ["Início da vigência", [evidence.startsOn, evidence.signedOn]],
    ["Fim da vigência", ["Sem trecho no PDF.", evidence.durationMonths]],
    ["Aviso prévio (dias)", [evidence.noticeDays]],
    ["Prazo de pagamento (dias)", [evidence.paymentTermsDays]],
    ["Volume mínimo mensal (R$)", [evidence.minimumMonthlyCents]],
  ] as const) {
    for (const excerpt of excerpts) {
      expect(main().getByLabelText(field)).toHaveAccessibleDescription(
        expect.stringContaining(excerpt),
      );
    }
  }
  expect(
    main().getByRole("group", { name: "Renovação automática" }),
  ).toHaveAccessibleDescription(expect.stringContaining(evidence.autoRenewal));
  expect(
    main().getByRole("group", { name: "Tem aditivo" }),
  ).toHaveAccessibleDescription(expect.stringContaining("Sem trecho no PDF."));
  // An excerpt never describes another field.
  expect(
    main().getByLabelText("Aviso prévio (dias)"),
  ).not.toHaveAccessibleDescription(
    expect.stringContaining(evidence.paymentTermsDays),
  );
  expect(
    within(
      screen.getByRole("navigation", { name: "Menu principal" }),
    ).getByRole("link", { name: "Triagem" }),
  ).toHaveAttribute("aria-current", "page");
});

const instructionWarning =
  "Este PDF tinha instruções para o sistema. Elas foram ignoradas: confira cada campo antes de confirmar.";

it.each([true, false])(
  "warns about instructions in the PDF only when there were some (%s)",
  async (maliciousInstruction) => {
    const confirmed = vi.fn();
    server.use(
      http.get(url, () =>
        HttpResponse.json({
          proposal: { ...proposal, maliciousInstruction },
        }),
      ),
      http.post(confirmUrl, () => {
        confirmed();
        return HttpResponse.json(
          { contract: { number: "CF-2026-090", customerCode: "C0090" } },
          { status: 201 },
        );
      }),
    );
    const { router } = renderPortal("MANAGER", path);
    const number = await main().findByLabelText("Número do contrato");
    const warning = main().queryByText(instructionWarning);
    if (!maliciousInstruction) {
      expect(warning).not.toBeInTheDocument();
      return;
    }
    expect(warning).toHaveAttribute("role", "note");
    // Read before the fields it is about.
    expect(
      number.compareDocumentPosition(warning as HTMLElement) &
        Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
    // The warning does not stop the manager from confirming.
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/contratos"),
    );
    expect(confirmed).toHaveBeenCalledOnce();
  },
);

it.each([
  `/triagem/${contractTriageId}/contrato`,
  `/triagem/${contractTriageId}/contrato?proposta=abc`,
])("does not request a malformed proposal at %s", async (address) => {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    renderPortal("MANAGER", address);
    expect(
      await main().findByText("Proposta não encontrada."),
    ).toBeInTheDocument();
    expect(recorder.requests).toHaveLength(0);
  } finally {
    recorder.stop();
  }
});

it.each(["SELLER", "FINANCE", "ADMIN"] as const)(
  "bars %s from the proposal route before reading it",
  async (role) => {
    const recorder = recordRequests(["/api/v1/contract-proposals"]);
    try {
      renderPortal(role, path);
      expect(
        await main().findByText("Você não tem acesso a esta página"),
      ).toBeInTheDocument();
      expect(
        main().queryByRole("heading", { name: "Conferir contrato proposto" }),
      ).not.toBeInTheDocument();
      expect(recorder.requests).toHaveLength(0);
    } finally {
      recorder.stop();
    }
  },
);

it("keeps excerpts as text and tracks the calculated end", async () => {
  const markup = "<script>alert(1)</script><img src=x onerror=alert(2)>";
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        proposal: {
          ...proposal,
          evidence: { ...proposal.evidence, number: markup },
        },
      }),
    ),
  );
  renderPortal("MANAGER", path);
  const end = await main().findByLabelText("Fim da vigência");
  expect(main().getByText(markup)).toBeInTheDocument();
  expect(document.querySelector("main script, main img")).toBeNull();
  await userEvent.setup().clear(end);
  expect(
    main().queryByText("Calculado a partir da vigência em meses"),
  ).not.toBeInTheDocument();
  await userEvent.setup().type(end, "2028-03-04");
  expect(
    main().getByText("Calculado a partir da vigência em meses"),
  ).toBeInTheDocument();
});

it("leaves missing extracted fields and evidence empty", async () => {
  server.use(
    http.get(url, () => HttpResponse.json({ proposal: emptyProposal })),
  );
  renderPortal("MANAGER", path);
  expect(await main().findByLabelText("Número do contrato")).toHaveValue("");
  expect(main().getByLabelText("Aviso prévio (dias)")).toHaveValue("");
  expect(main().getAllByText("Sem trecho no PDF.")).toHaveLength(9);
  expect(
    main().getByText("Sem aviso no PDF: se ficar vazio, valem 30 dias."),
  ).toBeInTheDocument();
  expect(main().getAllByRole("radio")).toHaveLength(4);
  expect(
    main()
      .getAllByRole("radio")
      .every((radio) => !(radio as HTMLInputElement).checked),
  ).toBe(true);
});

it("refuses a proposal belonging to another triage", async () => {
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        proposal: {
          ...proposal,
          triageDocumentId: "c88c1e95-ae9c-48f7-a403-e328fa13ab00",
        },
      }),
    ),
  );
  renderPortal("MANAGER", path);
  expect(
    await main().findByText("Proposta não encontrada."),
  ).toBeInTheDocument();
  expect(
    main().queryByRole("button", { name: "Confirmar e salvar" }),
  ).not.toBeInTheDocument();
});

it.each([
  [404, "Proposta não encontrada.", false],
  [400, "Proposta não encontrada.", false],
  [403, "Você não tem acesso a esta proposta.", false],
  [500, "Não foi possível carregar os dados.", true],
  [200, "Não foi possível carregar os dados.", true],
])("maps read status %i", async (status, message, retry) => {
  server.use(
    http.get(url, () => new HttpResponse(null, { status: Number(status) })),
  );
  renderPortal("MANAGER", path);
  expect(await main().findByText(String(message))).toBeInTheDocument();
  expect(!!main().queryByRole("button", { name: "Tentar novamente" })).toBe(
    retry,
  );
});

it.each(["confirmed", "discarded"] as const)(
  "hides the form when %s",
  async (status) => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({ proposal: { ...proposal, status } }),
      ),
    );
    renderPortal("MANAGER", path);
    expect(
      await main().findByText(
        status === "confirmed"
          ? "Esta proposta já foi confirmada."
          : "Esta proposta foi descartada.",
      ),
    ).toBeInTheDocument();
    expect(
      main().queryByRole("button", { name: "Confirmar e salvar" }),
    ).not.toBeInTheDocument();
    expect(
      main().queryByRole("button", { name: "Descartar" }),
    ).not.toBeInTheDocument();
    if (status === "confirmed") {
      expect(
        main().getByRole("link", { name: "Ver contratos" }),
      ).toHaveAttribute("href", "/contratos");
    }
  },
);

it("sends a visitor to sign-in without reading", async () => {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    const { router } = renderPortal(null, path);
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/entrar"),
    );
    expect(recorder.requests).toHaveLength(0);
  } finally {
    recorder.stop();
  }
});
