import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { server } from "@/shared/testing/msw/server";

import { apiOrigin, renderPortal } from "./testing/portal-harness";

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return { env: { ...actual.env, VITE_ORDERS_SOURCE: "api" } };
});

const id = "0f104afd-213b-4d73-a857-d24f8c047f7a";
const endpoint = `${apiOrigin}/api/v1/orders/${id}`;
const problem = "https://node-boilerplate.dev/problems/";
const missingReason = "Revise as linhas do PDF antes de enviar.";
const staleReason = "Os itens mudaram depois da revisão. Revise de novo.";

const cable = {
  productCode: "P00012",
  description: "Cabo de teste",
  unit: "M",
  quantity: 40,
  unitPriceCents: 1890,
  subtotalCents: 75_600,
  needsReview: true,
};
const conduit = {
  productCode: "P00013",
  description: "Eletroduto de teste",
  unit: "UN",
  quantity: 2,
  unitPriceCents: 1000,
  subtotalCents: 2000,
  needsReview: false,
};

type Decision = "included" | "excluded" | null;

function line(
  lineNumber: number,
  status: "matched" | "needs_review" | "not_found",
  productCode: string | null,
  printedText: string,
  quantity: number | null = 1,
) {
  return {
    lineNumber,
    printedText,
    productCode,
    quantity,
    unit: "UN",
    erpUnitPriceCents: productCode ? 1000 : null,
    printedUnitPriceCents: null,
    status,
    decision: null as Decision,
    decidedProductCode: null as string | null,
  };
}

type Review = { reviewedAt: string; current: boolean } | null;
const reviewedAt = "2026-12-11T13:30:00.000Z";

/** One PDF draft on the server, with its stored review. */
function serve() {
  const api = {
    order: detail([cable, conduit]),
    lines: [
      line(1, "matched", "P00012", "40 m <b>cabo de teste</b>"),
      line(2, "needs_review", "P00099", "Disjuntor sem item"),
      line(3, "not_found", null, "Peça sem correspondência"),
    ],
    review: null as Review,
    reviews: [] as unknown[],
    posts: [] as string[],
    itemSaves: 0,
    reads: { order: 0, lines: 0 },
    lineAnswers: [] as Array<() => Response>,
    reviewAnswers: [] as Array<() => Response | Promise<Response>>,
    submitAnswers: [] as Array<() => Response>,
  };
  const imported = () => ({
    orderId: id,
    lines: api.lines,
    review: api.review,
  });
  server.use(
    http.get(endpoint, () => {
      api.reads.order += 1;
      return HttpResponse.json(api.order);
    }),
    http.get(`${endpoint}/import-lines`, () => {
      api.reads.lines += 1;
      const answer = api.lineAnswers.shift();
      if (answer) return answer();
      return HttpResponse.json(imported());
    }),
    http.put(`${endpoint}/items`, async ({ request }) => {
      api.itemSaves += 1;
      const { items } = (await request.json()) as {
        items: { productCode: string; quantity: number }[];
      };
      api.order = detail(
        items.map(({ productCode, quantity }) => {
          const item = productCode === cable.productCode ? cable : conduit;
          return {
            ...item,
            quantity,
            subtotalCents: quantity * item.unitPriceCents,
          };
        }),
      );
      if (api.review) api.review = { ...api.review, current: false };
      return HttpResponse.json(api.order);
    }),
    http.put(`${endpoint}/import-review`, async ({ request }) => {
      api.reviews.push(await request.json());
      const answer = api.reviewAnswers.shift();
      if (answer) return answer();
      api.review = { reviewedAt, current: true };
      return HttpResponse.json(imported());
    }),
    http.post(`${endpoint}/submit`, async ({ request }) => {
      api.posts.push(await request.text());
      const answer = api.submitAnswers.shift();
      if (answer) return answer();
      api.order = { ...api.order, status: "SENT" };
      return HttpResponse.json({
        status: "SENT",
        erpOrderNumber: 70001,
        valuesChanged: false,
      });
    }),
  );
  return api;
}

function detail(items: (typeof cable)[]) {
  return {
    id,
    status: "DRAFT",
    customer: { code: "C0007", companyName: "Elétrica Suape" },
    items,
    totalCents: items.reduce((sum, item) => sum + item.subtotalCents, 0),
    credit: { availableCents: 2_000_000, exceedsCents: 0 },
    history: [],
    submissionEnabled: true,
  };
}

function refusal(
  status: number,
  type: string,
  extra: Record<string, unknown> = {},
) {
  return () =>
    HttpResponse.json(
      { type: `${problem}${type}`, title: "Problem", status, ...extra },
      { status },
    );
}

function open() {
  renderPortal("SELLER", `/pedidos/${id}`);
  return userEvent.setup();
}

const panel = () =>
  screen.findByRole("region", { name: "Linhas do PDF para revisar" });
const choice = (lineNumber: number) =>
  screen.findByRole("combobox", { name: `Decisão da linha ${lineNumber}` });
const conclude = () =>
  screen.findByRole("button", { name: "Concluir revisão" });
const send = () => screen.findByRole("button", { name: "Enviar ao ERP" });

async function usable(button: Promise<HTMLElement>) {
  const found = await button;
  await waitFor(() => {
    expect(found).not.toHaveAttribute("aria-disabled", "true");
    expect(found).not.toHaveAttribute("aria-busy", "true");
  });
  return found;
}

async function decideAll(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(await choice(2), "Não incluir no pedido");
  await user.selectOptions(await choice(3), "Não incluir no pedido");
}

afterEach(() => sessionStorage.clear());

describe("review of the imported PDF lines", () => {
  it("lists every line in order, matched ones included, as inert text", async () => {
    serve();
    open();

    const region = within(await panel());
    const entries = region.getAllByRole("listitem");
    expect(entries).toHaveLength(3);
    expect(entries[0]).toHaveTextContent("Linha 1");
    expect(entries[0]).toHaveTextContent("Correspondência encontrada");
    expect(entries[0]).toHaveTextContent("40 m <b>cabo de teste</b>");
    expect(entries[0]).toHaveTextContent(
      "Produto sugerido: P00012 · Cabo de teste",
    );
    expect(entries[1]).toHaveTextContent("Para revisar");
    expect(entries[2]).toHaveTextContent("Não encontrada");
    expect(await choice(1)).toHaveValue("P00012");
    expect(await choice(2)).toHaveValue("");
    expect(await choice(3)).toHaveValue("");
  });

  it("offers only products of the order and says which one must be added", async () => {
    serve();
    open();

    const options = within(await choice(2)).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Escolha",
      "Incluir: P00012 · Cabo de teste",
      "Incluir: P00013 · Eletroduto de teste",
      "Não incluir no pedido",
    ]);
    expect(await panel()).toHaveTextContent(
      "O produto sugerido P00099 não está no pedido. Acrescente-o antes de incluir a linha.",
    );
  });

  it("concludes only with every line decided, in one request", async () => {
    const api = serve();
    const user = open();

    expect(await conclude()).toHaveAttribute("aria-disabled", "true");
    await user.click(await conclude());
    expect(api.reviews).toEqual([]);

    await user.selectOptions(await choice(2), "P00013");
    await user.selectOptions(await choice(3), "Não incluir no pedido");
    await user.click(await usable(conclude()));

    expect(
      await screen.findByText(/^Revisão feita em 11\/12 às 10h30/),
    ).toBeInTheDocument();
    expect(api.reviews).toEqual([
      {
        items: [
          { productCode: "P00012", quantity: 40 },
          { productCode: "P00013", quantity: 2 },
        ],
        lines: [
          { lineNumber: 1, decision: "included", productCode: "P00012" },
          { lineNumber: 2, decision: "included", productCode: "P00013" },
          { lineNumber: 3, decision: "excluded" },
        ],
      },
    ]);
    expect(await choice(2)).toHaveValue("P00013");
  });

  it("shows the stored decisions when the order is opened again", async () => {
    const api = serve();
    api.lines[0] = { ...api.lines[0]!, decision: "excluded" };
    api.lines[1] = { ...api.lines[1]!, decision: "excluded" };
    api.lines[2] = {
      ...api.lines[2]!,
      decision: "included",
      decidedProductCode: "P00013",
    };
    api.review = { reviewedAt, current: true };
    open();

    expect(await choice(1)).toHaveDisplayValue("Não incluir no pedido");
    expect(await choice(3)).toHaveValue("P00013");
    expect(await conclude()).toHaveAttribute("aria-disabled", "true");
    expect(await conclude()).toHaveAccessibleDescription(
      "O produto P00012 da linha 1 continua no pedido. Retire-o ou inclua a linha.",
    );
  });

  it("describes each decision with the line text and announces the saved review", async () => {
    serve();
    const user = open();

    const first = await choice(1);
    expect(first).toHaveAccessibleDescription(/40 m <b>cabo de teste<\/b>/);
    expect(first).toHaveAccessibleDescription(
      /Produto sugerido: P00012 · Cabo de teste/,
    );

    await decideAll(user);
    await user.click(await usable(conclude()));

    expect(await within(await panel()).findByRole("status")).toHaveTextContent(
      /^Revisão feita em 11\/12 às 10h30/,
    );
  });

  it("warns without blocking when a product appears in two lines and one is excluded", async () => {
    const api = serve();
    api.order = detail([{ ...cable, quantity: 15, subtotalCents: 28_350 }]);
    api.lines = [
      line(1, "needs_review", "P00012", "10 m cabo de teste", 10),
      line(2, "needs_review", "P00012", "5 m cabo de teste", 5),
    ];
    const user = open();

    await user.selectOptions(await choice(1), "P00012");
    await user.selectOptions(await choice(2), "Não incluir no pedido");

    expect(
      await screen.findByText(
        "P00012 continua no pedido com 15; confira a quantidade.",
      ),
    ).toBeInTheDocument();
    await user.click(await usable(conclude()));
    expect(api.reviews).toHaveLength(1);
  });

  it.each([
    ["is refused", refusal(422, "import-review-invalid")],
    ["fails", () => HttpResponse.error()],
  ])("keeps the choices when the review %s", async (_name, answer) => {
    const api = serve();
    api.reviewAnswers.push(answer);
    const user = open();

    await decideAll(user);
    await user.click(await usable(conclude()));

    expect(
      await screen.findByText(
        "Não foi possível gravar a revisão. Tente de novo.",
      ),
    ).toBeInTheDocument();
    expect(await choice(2)).toHaveDisplayValue("Não incluir no pedido");
    expect(api.reviews).toHaveLength(1);
  });

  it("reads again when the items changed in another place, without resending", async () => {
    const api = serve();
    api.reviewAnswers.push(refusal(409, "import-review-stale-items"));
    const user = open();
    await decideAll(user);
    const before = { ...api.reads };

    await user.click(await usable(conclude()));

    expect(
      await screen.findByText(
        "Os itens mudaram. Confira o pedido e conclua a revisão de novo.",
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(api.reads.order).toBeGreaterThan(before.order);
      expect(api.reads.lines).toBeGreaterThan(before.lines);
    });
    expect(api.reviews).toHaveLength(1);
  });
});

describe("concluding is unavailable", () => {
  it("once an included product leaves the order", async () => {
    const api = serve();
    const user = open();
    await user.selectOptions(await choice(2), "P00013");
    await user.selectOptions(await choice(3), "Não incluir no pedido");
    await usable(conclude());

    await user.click(
      screen.getByRole("button", {
        name: /Remover.*Eletroduto|Remover P00013/,
      }),
    );

    await waitFor(async () => expect(await choice(2)).toHaveValue(""));
    expect(await conclude()).toHaveAttribute("aria-disabled", "true");
    expect(api.reviews).toEqual([]);
  });

  it("while a typed quantity is not saved yet", async () => {
    serve();
    const user = open();
    await decideAll(user);
    await usable(conclude());

    const quantity = screen.getByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await user.clear(quantity);
    await user.type(quantity, "5");

    expect(await conclude()).toHaveAttribute("aria-disabled", "true");
    expect(await conclude()).toHaveAccessibleDescription(
      "Aguarde salvar ou corrija as quantidades antes de concluir a revisão.",
    );
  });

  it("when an excluded line still has its product in the order", async () => {
    const api = serve();
    const user = open();

    await user.selectOptions(await choice(1), "Não incluir no pedido");
    await decideAll(user);

    const reason =
      "O produto P00012 da linha 1 continua no pedido. Retire-o ou inclua a linha.";
    expect(await conclude()).toHaveAttribute("aria-disabled", "true");
    expect(await conclude()).toHaveAccessibleDescription(reason);
    expect(within(await panel()).getAllByText(reason).length).toBeGreaterThan(
      0,
    );
    await user.click(await conclude());
    expect(api.reviews).toEqual([]);

    await user.click(
      screen.getByRole("button", {
        name: /Remover.*Cabo|Remover P00012/,
      }),
    );

    await usable(conclude());
  });

  it("locks item editing while the review is being saved", async () => {
    const api = serve();
    let resolveReview: ((response: Response) => void) | undefined;
    api.reviewAnswers.push(
      () =>
        new Promise<Response>((resolve) => {
          resolveReview = resolve;
        }),
    );
    const user = open();
    await decideAll(user);

    await user.click(await usable(conclude()));

    const removeButton = screen.getByRole("button", {
      name: /Remover.*Eletroduto|Remover P00013/,
    });
    await waitFor(() =>
      expect(removeButton).toHaveAttribute("aria-disabled", "true"),
    );
    await user.click(removeButton);
    expect(api.itemSaves).toBe(0);

    api.review = { reviewedAt, current: true };
    resolveReview?.(
      HttpResponse.json({
        orderId: id,
        lines: api.lines,
        review: api.review,
      }),
    );
    await screen.findByText(/^Revisão feita em 11\/12 às 10h30/);
    await waitFor(() =>
      expect(removeButton).not.toHaveAttribute("aria-disabled", "true"),
    );
  });

  it("and so is every control once the order leaves the draft", async () => {
    const api = serve();
    api.lines[0] = {
      ...api.lines[0]!,
      decision: "included",
      decidedProductCode: "P00012",
    };
    api.lines[1] = { ...api.lines[1]!, decision: "excluded" };
    api.reviewAnswers.push(() => {
      api.order = { ...api.order, status: "SENT" };
      return refusal(409, "order-not-draft")();
    });
    const user = open();
    await user.selectOptions(await choice(3), "Não incluir no pedido");

    await user.click(await usable(conclude()));

    expect(
      await screen.findByText("O pedido não aceita mais alterações."),
    ).toBeInTheDocument();
    const region = within(await panel());
    await waitFor(() =>
      expect(region.queryAllByRole("combobox")).toHaveLength(0),
    );
    expect(
      region.queryByRole("button", { name: "Concluir revisão" }),
    ).not.toBeInTheDocument();
    expect(region.getByText("Incluída: P00012")).toBeInTheDocument();
    expect(region.getByText("Não incluída no pedido")).toBeInTheDocument();
    expect(region.getByText("Sem decisão")).toBeInTheDocument();
  });
});

describe("sending a PDF draft", () => {
  it("does not confirm changed prices once the review is outdated", async () => {
    const api = serve();
    api.review = { reviewedAt, current: true };
    api.submitAnswers.push(() =>
      HttpResponse.json(
        {
          type: `${problem}order-prices-changed`,
          title: "Problem",
          status: 409,
          items: [
            {
              productCode: "P00012",
              oldUnitPriceCents: 1890,
              newUnitPriceCents: 1940,
            },
          ],
          newTotalCents: 79_600,
        },
        { status: 409, headers: { "Order-Price-Quote": "quote-1" } },
      ),
    );
    api.reviewAnswers.push(() => {
      api.review = { reviewedAt, current: false };
      return refusal(409, "import-review-stale-items")();
    });
    const user = open();
    await panel();
    await user.click(await usable(send()));
    const confirm = () =>
      screen.findByRole("button", { name: "Confirmar preços e enviar" });
    await usable(confirm());

    await decideAll(user);
    await user.click(await usable(conclude()));

    await waitFor(async () =>
      expect(await confirm()).toHaveAccessibleDescription(staleReason),
    );
    expect(await confirm()).toHaveAttribute("aria-disabled", "true");
    await user.click(await confirm());
    expect(api.posts).toHaveLength(1);
  });

  it("waits for the review, without a checkbox, then sends no confirmation", async () => {
    const api = serve();
    const user = open();
    await panel();

    const button = await send();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(missingReason);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(button);
    expect(api.posts).toEqual([]);

    await decideAll(user);
    await user.click(await usable(conclude()));
    await user.click(await usable(send()));

    expect(
      await screen.findByText("Enviado ao ERP · nº 70001"),
    ).toBeInTheDocument();
    expect(api.posts).toEqual([""]);
  });

  it("keeps sending locked when the PDF lines cannot be loaded", async () => {
    const api = serve();
    server.use(
      http.get(`${endpoint}/import-lines`, () =>
        HttpResponse.json({ title: "Unavailable" }, { status: 503 }),
      ),
    );
    const user = open();

    expect(
      await screen.findByText("Não foi possível carregar as linhas do PDF."),
    ).toBeInTheDocument();
    const button = await send();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(
      "Não foi possível conferir as linhas do PDF. Tente carregar as linhas novamente antes de enviar.",
    );
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(button);
    expect(api.posts).toEqual([]);
  });

  it("asks for a new review once a quantity changes", async () => {
    const api = serve();
    api.review = { reviewedAt, current: true };
    const user = open();
    await panel();
    await usable(send());

    const quantity = screen.getByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await user.clear(quantity);
    await user.type(quantity, "5");
    await user.tab();

    await waitFor(async () =>
      expect(await send()).toHaveAccessibleDescription(staleReason),
    );
    expect(await send()).toHaveAttribute("aria-disabled", "true");
    expect(api.posts).toEqual([]);
  });

  it("locks sending when re-reading import lines fails after a quantity change", async () => {
    const api = serve();
    api.review = { reviewedAt, current: true };
    const user = open();
    await panel();
    await usable(send());

    api.lineAnswers.push(() =>
      HttpResponse.json({ title: "Internal error" }, { status: 500 }),
    );
    const quantity = screen.getByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await user.clear(quantity);
    await user.type(quantity, "5");
    await user.tab();

    await waitFor(async () =>
      expect(await send()).toHaveAccessibleDescription(
        "Não foi possível conferir as linhas do PDF. Tente carregar as linhas novamente antes de enviar.",
      ),
    );
    expect(await send()).toHaveAttribute("aria-disabled", "true");
    await user.click(await send());
    expect(api.posts).toEqual([]);
  });

  it("reads the imported lines again when another order read changes items", async () => {
    const api = serve();
    api.review = { reviewedAt, current: true };
    const { queryClient } = renderPortal("SELLER", `/pedidos/${id}`);
    await panel();
    await usable(send());
    expect(api.reads.lines).toBe(1);

    api.order = detail([
      { ...cable, quantity: 5, subtotalCents: 9450 },
      conduit,
    ]);
    api.review = { reviewedAt, current: false };
    await queryClient.invalidateQueries({ queryKey: ["orders", "api", id] });

    await waitFor(() => expect(api.reads.lines).toBe(2));
    await waitFor(async () =>
      expect(await send()).toHaveAccessibleDescription(staleReason),
    );
    expect(await send()).toHaveAttribute("aria-disabled", "true");
  });

  it("explains the server refusal, reads the lines again and does not resend", async () => {
    const api = serve();
    api.review = { reviewedAt, current: true };
    api.submitAnswers.push(() => {
      api.review = { reviewedAt, current: false };
      return refusal(409, "import-review-required", { reason: "stale" })();
    });
    const user = open();
    await panel();
    const before = api.reads.lines;

    await user.click(await usable(send()));

    await waitFor(() => expect(api.reads.lines).toBeGreaterThan(before));
    await waitFor(async () =>
      expect(await send()).toHaveAttribute("aria-disabled", "true"),
    );
    expect(screen.getAllByText(staleReason).length).toBeGreaterThan(0);
    expect(api.posts).toHaveLength(1);
  });
});
