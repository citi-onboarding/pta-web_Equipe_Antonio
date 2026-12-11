import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";

import {
  confirmBody,
  confirmedContract,
  confirmUrl,
  contractTriage,
  contractTriageId,
  emptyProposal,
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
import { keepPortalMenuOpen } from "@/shared/testing/portal-shell";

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

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

async function open() {
  server.use(http.get(proposalUrl, () => HttpResponse.json({ proposal })));
  const rendered = renderPortal("MANAGER", path);
  await main().findByRole("button", { name: "Confirmar e salvar" });
  return rendered;
}

it("sends corrected cents once and opens a refreshed contract list", async () => {
  const recorder = recordRequests([
    "/api/v1/contract-proposals",
    "/api/v1/contracts",
  ]);
  server.use(
    http.post(confirmUrl, () =>
      HttpResponse.json(confirmedContract, { status: 201 }),
    ),
  );
  try {
    const { router, queryClient } = await open();
    // A list seen before stays fresh for a minute unless the save invalidates it.
    queryClient.setQueryData(["contracts", "api", "list"], {
      asOf: "2026-12-08",
      contracts: [],
    });
    const user = userEvent.setup();
    await user.clear(main().getByLabelText("Volume mínimo mensal (R$)"));
    await user.type(
      main().getByLabelText("Volume mínimo mensal (R$)"),
      "35.000,00",
    );
    await user.click(
      main().getByRole("button", { name: "Confirmar e salvar" }),
    );
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/contratos"),
    );
    await recorder.settled();
    const posts = recorder.requests.filter(
      (request) => request.method === "POST",
    );
    expect(posts).toHaveLength(1);
    expect(JSON.parse(posts[0].body)).toEqual(confirmBody);
    await vi.waitFor(() =>
      expect(
        recorder.requests.some(
          (request) =>
            request.path.startsWith("/api/v1/contracts") &&
            request.method === "GET",
        ),
      ).toBe(true),
    );
  } finally {
    recorder.stop();
  }
});

it("refuses an end before the start locally and focuses the end", async () => {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    await open();
    const end = main().getByLabelText("Fim da vigência");
    await userEvent.setup().clear(end);
    await userEvent.setup().type(end, "2026-01-01");
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    expect(
      await main().findByText("O fim precisa ser depois do início"),
    ).toBeInTheDocument();
    expect(end).toHaveFocus();
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(0);
  } finally {
    recorder.stop();
  }
});

it("places a known server refusal beside its field without losing values", async () => {
  server.use(
    http.post(confirmUrl, () =>
      HttpResponse.json(problem(422, "The customer does not exist."), {
        status: 422,
      }),
    ),
  );
  const { router } = await open();
  await userEvent
    .setup()
    .click(main().getByRole("button", { name: "Confirmar e salvar" }));
  expect(
    await main().findByText("Cliente não encontrado no cadastro."),
  ).toBeInTheDocument();
  expect(main().getByLabelText("Código do cliente")).toHaveFocus();
  expect(main().getByLabelText("Código do cliente")).toHaveValue("C0090");
  expect(router.state.location.pathname).toBe(
    `/triagem/${contractTriageId}/contrato`,
  );
});

it("allows only one confirmation while the answer is pending", async () => {
  let answer: ((value: Response) => void) | undefined;
  server.use(
    http.post(
      confirmUrl,
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    ),
  );
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    await open();
    const button = main().getByRole("button", { name: "Confirmar e salvar" });
    await userEvent.setup().click(button);
    await userEvent.setup().click(button);
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(main().getByRole("button", { name: "Descartar" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(1);
  } finally {
    answer?.(HttpResponse.json(confirmedContract, { status: 201 }));
    recorder.stop();
  }
});

it.each([
  [
    422,
    "Aviso maior que a vigência.",
    "O aviso precisa ser menor que a vigência.",
    "Aviso prévio (dias)",
  ],
  [
    422,
    "The end must be after the start.",
    "O fim precisa ser depois do início",
    "Fim da vigência",
  ],
  [
    409,
    "Contract number already exists.",
    "Já existe um contrato com este número.",
    "Número do contrato",
  ],
] as const)(
  "places refusal %s %s beside its field",
  async (status, detail, message, field) => {
    server.use(
      http.post(confirmUrl, () =>
        HttpResponse.json(problem(status, detail), { status }),
      ),
    );
    await open();
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    expect(await main().findByText(message)).toBeInTheDocument();
    expect(main().getByLabelText(field)).toHaveFocus();
  },
);

it.each([
  [
    422,
    "Unrecognized detail",
    "O servidor recusou os dados. Confira os campos.",
  ],
  [403, "Forbidden", "Você não tem acesso para confirmar este contrato."],
  [404, "Missing", "Proposta não encontrada."],
  [
    500,
    "Failure",
    "Não foi possível confirmar. Confira a lista de contratos antes de tentar de novo.",
  ],
] as const)(
  "shows a general refusal for %i",
  async (status, detail, message) => {
    server.use(
      http.post(confirmUrl, () =>
        HttpResponse.json(problem(status, detail), { status }),
      ),
    );
    const recorder = recordRequests(["/api/v1/contract-proposals"]);
    try {
      const { router } = await open();
      await userEvent
        .setup()
        .click(main().getByRole("button", { name: "Confirmar e salvar" }));
      expect(await main().findByText(message)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(
        `/triagem/${contractTriageId}/contrato`,
      );
      expect(main().getByLabelText("Número do contrato")).toHaveValue(
        "CF-2026-090",
      );
      // A general refusal names no field.
      expect(
        main()
          .getAllByRole("textbox")
          .filter((input) => input.getAttribute("aria-invalid") === "true"),
      ).toEqual([]);
      expect(main().getAllByRole("alert")).toHaveLength(1);
      expect(
        recorder.requests.filter((request) => request.method === "POST"),
      ).toHaveLength(1);
    } finally {
      recorder.stop();
    }
  },
);

it("refuses to erase an extracted notice before sending", async () => {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    await open();
    const notice = main().getByLabelText("Aviso prévio (dias)");
    await userEvent.setup().clear(notice);
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    expect(
      await main().findByText("Informe o aviso prévio."),
    ).toBeInTheDocument();
    expect(notice).toHaveFocus();
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(0);
  } finally {
    recorder.stop();
  }
});

it("rereads a proposal decided elsewhere", async () => {
  let decided = false;
  server.use(
    http.get(proposalUrl, () =>
      HttpResponse.json({
        proposal: { ...proposal, status: decided ? "confirmed" : "pending" },
      }),
    ),
    http.post(confirmUrl, () => {
      decided = true;
      return HttpResponse.json(
        problem(409, "The proposal has already been decided."),
        { status: 409 },
      );
    }),
  );
  renderPortal("MANAGER", path);
  await userEvent
    .setup()
    .click(await main().findByRole("button", { name: "Confirmar e salvar" }));
  expect(
    await main().findByText("Esta proposta já foi confirmada."),
  ).toBeInTheDocument();
  expect(
    main().queryByRole("button", { name: "Confirmar e salvar" }),
  ).not.toBeInTheDocument();
});

async function openWith(answer: typeof proposal | typeof emptyProposal) {
  server.use(
    http.get(proposalUrl, () => HttpResponse.json({ proposal: answer })),
  );
  renderPortal("MANAGER", path);
  await main().findByRole("button", { name: "Confirmar e salvar" });
}

function choose(group: string, answer: "Sim" | "Não") {
  const fieldset = main().getByRole("group", { name: group });
  return userEvent
    .setup()
    .click(within(fieldset).getByRole("radio", { name: answer }));
}

async function fill(label: string, value: string) {
  const user = userEvent.setup();
  const input = main().getByLabelText(label);
  await user.clear(input);
  if (value) await user.type(input, value);
}

async function confirmAndReadBody() {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    await vi.waitFor(() =>
      expect(
        recorder.requests.filter((request) => request.method === "POST"),
      ).toHaveLength(1),
    );
    await recorder.settled();
    const post = recorder.requests.find((request) => request.method === "POST");
    return JSON.parse(post?.body ?? "null") as unknown;
  } finally {
    recorder.stop();
  }
}

it("puts each local refusal beside its field and sends nothing", async () => {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  try {
    await openWith(emptyProposal);
    await fill("Início da vigência", "2026-01-01");
    await fill("Fim da vigência", "2028-01-01");
    await fill("Aviso prévio (dias)", "730");
    await fill("Prazo de pagamento (dias)", "2,5");
    await fill("Volume mínimo mensal (R$)", "35.00");
    await choose("Tem aditivo", "Não");
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));

    expect(
      await main().findByLabelText("Número do contrato"),
    ).toHaveAccessibleDescription(
      expect.stringContaining("Preencha este campo."),
    );
    expect(main().getByLabelText("Número do contrato")).toHaveFocus();
    expect(
      main().getByLabelText("Aviso prévio (dias)"),
    ).toHaveAccessibleDescription(
      expect.stringContaining("O aviso precisa ser menor que a vigência."),
    );
    expect(
      main().getByRole("group", { name: "Renovação automática" }),
    ).toHaveAccessibleDescription(
      expect.stringContaining("Escolha Sim ou Não."),
    );
    expect(
      main().getByLabelText("Prazo de pagamento (dias)"),
    ).toHaveAccessibleDescription(
      expect.stringContaining("Use um número inteiro de dias, de 0 a 3650."),
    );
    expect(
      main().getByLabelText("Volume mínimo mensal (R$)"),
    ).toHaveAccessibleDescription(
      expect.stringContaining(
        "Use um valor em reais, como 35.000,00, até 21.474.836,47.",
      ),
    );
    expect(
      main().getByRole("group", { name: "Tem aditivo" }),
    ).not.toHaveAccessibleDescription(
      expect.stringContaining("Escolha Sim ou Não."),
    );
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(0);
  } finally {
    recorder.stop();
  }
});

it("converts money and leaves an empty notice out of the body", async () => {
  server.use(
    http.post(confirmUrl, () =>
      HttpResponse.json(confirmedContract, { status: 201 }),
    ),
  );
  await openWith(emptyProposal);
  await fill("Número do contrato", "CF-1");
  await fill("Início da vigência", "2026-01-01");
  await fill("Fim da vigência", "2026-12-31");
  await choose("Renovação automática", "Não");
  await fill("Prazo de pagamento (dias)", "30");
  await fill("Volume mínimo mensal (R$)", "R$ 1.234,5");
  await choose("Tem aditivo", "Não");

  expect(await confirmAndReadBody()).toEqual({
    customerCode: "C0090",
    number: "CF-1",
    startsOn: "2026-01-01",
    endsOn: "2026-12-31",
    autoRenewal: false,
    paymentTermsDays: 30,
    minimumMonthlyCents: 123450,
    hasAmendment: false,
  });
});

it("sends the inclusive limits", async () => {
  server.use(
    http.post(confirmUrl, () =>
      HttpResponse.json(confirmedContract, { status: 201 }),
    ),
  );
  await openWith(proposal);
  await fill("Aviso prévio (dias)", "0");
  await fill("Prazo de pagamento (dias)", "3650");
  await fill("Volume mínimo mensal (R$)", "21.474.836,47");

  expect(await confirmAndReadBody()).toEqual({
    ...confirmBody,
    noticeDays: 0,
    paymentTermsDays: 3650,
    minimumMonthlyCents: 2147483647,
  });
});

it("treats a saved answer outside the contract as uncertain", async () => {
  server.use(
    http.post(confirmUrl, () =>
      HttpResponse.json({ contract: {} }, { status: 201 }),
    ),
  );
  const { router } = await open();
  await userEvent
    .setup()
    .click(main().getByRole("button", { name: "Confirmar e salvar" }));

  expect(await main().findByRole("alert")).toHaveTextContent(
    "Não foi possível confirmar. Confira a lista de contratos antes de tentar de novo.",
  );
  expect(router.state.location.pathname).toBe(
    `/triagem/${contractTriageId}/contrato`,
  );
});

it("logs and stores none of the proposal", async () => {
  const marker = "MARCADOR-7781";
  const spies = (["log", "info", "warn", "error", "debug"] as const).map(
    (method) => vi.spyOn(console, method).mockImplementation(() => undefined),
  );
  server.use(
    http.post(confirmUrl, () =>
      HttpResponse.json(problem(422, "The customer does not exist."), {
        status: 422,
      }),
    ),
  );
  try {
    await openWith({
      ...proposal,
      evidence: { ...proposal.evidence, number: `Contrato ${marker}` },
    });
    expect(main().getByText(`Contrato ${marker}`)).toBeInTheDocument();
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    await main().findByText("Cliente não encontrado no cadastro.");

    const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
    expect(logged).not.toContain(marker);
    expect(logged).not.toContain("CF-2026-090");
    expect(localStorage.length).toBe(0);
    const stored = JSON.stringify(Object.entries(sessionStorage));
    expect(stored).not.toContain(marker);
    expect(stored).not.toContain("CF-2026-090");
  } finally {
    spies.forEach((spy) => spy.mockRestore());
  }
});

it("shows the proposal as confirmed when the manager goes back after saving", async () => {
  server.use(
    http.post(confirmUrl, () =>
      HttpResponse.json(confirmedContract, { status: 201 }),
    ),
  );
  const { router } = await open();
  // The server now answers the decided proposal, but a fresh cached read
  // would still show the pending form.
  server.use(
    http.get(proposalUrl, () =>
      HttpResponse.json({ proposal: { ...proposal, status: "confirmed" } }),
    ),
  );
  await userEvent
    .setup()
    .click(main().getByRole("button", { name: "Confirmar e salvar" }));
  await vi.waitFor(() =>
    expect(router.state.location.pathname).toBe("/contratos"),
  );

  await router.navigate(-1);

  // The page remounts its landmark on the way back: query it each time.
  await vi.waitFor(() =>
    expect(
      main().getByText("Esta proposta já foi confirmada."),
    ).toBeInTheDocument(),
  );
  expect(
    main().queryByRole("button", { name: "Confirmar e salvar" }),
  ).not.toBeInTheDocument();
});

it("refuses the 30-day default notice locally when the term is not longer", async () => {
  const recorder = recordRequests(["/api/v1/contract-proposals"]);
  server.use(
    http.get(proposalUrl, () =>
      HttpResponse.json({ proposal: { ...proposal, noticeDays: null } }),
    ),
  );
  try {
    renderPortal("MANAGER", path);
    const end = await main().findByLabelText("Fim da vigência");
    const user = userEvent.setup();
    await user.clear(end);
    await user.type(end, "2026-04-04");
    await user.click(
      main().getByRole("button", { name: "Confirmar e salvar" }),
    );
    expect(
      await main().findByText(
        "Sem aviso, valem 30 dias, e o aviso precisa ser menor que a vigência.",
      ),
    ).toBeInTheDocument();
    expect(main().getByLabelText("Aviso prévio (dias)")).toHaveFocus();
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(0);
  } finally {
    recorder.stop();
  }
});

it("opens a numeric keyboard for whole days and a decimal one for reais", async () => {
  await open();
  for (const label of ["Aviso prévio (dias)", "Prazo de pagamento (dias)"]) {
    expect(main().getByLabelText(label)).toHaveAttribute(
      "inputmode",
      "numeric",
    );
  }
  expect(main().getByLabelText("Volume mínimo mensal (R$)")).toHaveAttribute(
    "inputmode",
    "decimal",
  );
});

async function editNumber() {
  const user = userEvent.setup();
  const number = main().getByLabelText("Número do contrato");
  await user.clear(number);
  await user.type(number, "CF-EDITADO");
  expect(number).toHaveValue("CF-EDITADO");
  return user;
}

it("decides nothing when the manager leaves in the middle of an edit", async () => {
  server.use(
    http.get(`${triageUrl}/${contractTriageId}`, () =>
      HttpResponse.json(contractTriage),
    ),
  );
  const recorder = recordRequests(["/api/"]);
  try {
    const { router } = await open();
    const user = await editNumber();
    await user.click(
      main().getByRole("link", { name: /Resultado da triagem$/ }),
    );
    expect(
      await screen.findByRole("button", { name: "Propor cadastro" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/triagem/${contractTriageId}`);
    await recorder.settled();
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toEqual([]);
  } finally {
    recorder.stop();
  }
});

it("decides nothing when the manager leaves with the discard question open", async () => {
  server.use(
    http.get(`${apiOrigin}/api/v1/contracts`, () =>
      HttpResponse.json({ asOf: "2026-12-08", contracts: [] }),
    ),
  );
  // The main menu stays open, so its link can be clicked like any other.
  keepPortalMenuOpen();
  const recorder = recordRequests(["/api/"]);
  try {
    const { router } = await open();
    const user = await editNumber();
    await user.click(main().getByRole("button", { name: "Descartar" }));
    expect(
      main().getByRole("button", { name: "Confirmar descarte" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Contratos" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/contratos"),
    );
    await vi.waitFor(() =>
      expect(
        recorder.requests.some(
          (request) => request.path === "/api/v1/contracts",
        ),
      ).toBe(true),
    );
    await recorder.settled();
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toEqual([]);
  } finally {
    recorder.stop();
  }
});

it("goes to sign-in and shows nothing as saved when the confirmation answers 401", async () => {
  server.use(
    http.post(confirmUrl, () =>
      HttpResponse.json(problem(401, "The session has expired."), {
        status: 401,
      }),
    ),
  );
  const recorder = recordRequests(["/api/"]);
  try {
    const { router } = await open();
    const visited: string[] = [];
    const stop = router.subscribe((state) => {
      visited.push(state.location.pathname);
    });
    await userEvent
      .setup()
      .click(main().getByRole("button", { name: "Confirmar e salvar" }));
    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    await recorder.settled();
    stop();
    expect(router.state.location.pathname).toBe("/entrar");
    expect(visited).not.toContain("/contratos");
    expect(
      recorder.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(1);
    expect(
      recorder.requests.filter((request) =>
        request.path.startsWith("/api/v1/contracts"),
      ),
    ).toEqual([]);
    expect(document.body).not.toHaveTextContent(/salv|confirmad/i);
  } finally {
    recorder.stop();
  }
});
