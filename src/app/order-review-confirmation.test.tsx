import { screen, waitFor } from "@testing-library/react";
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
const label = "Revisei as linhas marcadas para revisão";
const reason = "Marque que revisou as linhas antes de enviar.";

const metre = {
  productCode: "P00012",
  description: "Cabo de teste",
  unit: "M",
  quantity: 40,
  unitPriceCents: 1890,
  subtotalCents: 75_600,
  needsReview: true,
};
const unit = { ...metre, unit: "UN", needsReview: false };

const notFoundLine = {
  lineNumber: 2,
  printedText: "Peça sem correspondência",
  productCode: null,
  quantity: 1,
  unit: "UN",
  erpUnitPriceCents: null,
  printedUnitPriceCents: 1500,
  status: "not_found",
  decision: null,
  decidedProductCode: null,
};

function detail(item: typeof metre) {
  return {
    id,
    status: "DRAFT",
    customer: { code: "C0007", companyName: "Elétrica Suape" },
    items: [item],
    totalCents: item.subtotalCents,
    credit: { availableCents: 2_000_000, exceedsCents: 0 },
    history: [],
    submissionEnabled: true,
  };
}

type Posted = { quote: string | null; body: string };

/** One draft on the server, its PDF lines and the answers of each send. */
function serve(item = metre, lines: (typeof notFoundLine)[] = []) {
  const api = {
    order: detail(item),
    posts: [] as Posted[],
    answers: [] as Array<() => Response>,
  };
  server.use(
    http.get(endpoint, () => HttpResponse.json(api.order)),
    http.get(`${endpoint}/import-lines`, () =>
      HttpResponse.json({ orderId: id, lines, review: null }),
    ),
    http.put(`${endpoint}/items`, async ({ request }) => {
      const { items } = (await request.json()) as {
        items: { quantity: number }[];
      };
      const [{ quantity }] = items;
      api.order = detail({
        ...item,
        quantity,
        subtotalCents: quantity * item.unitPriceCents,
      });
      return HttpResponse.json(api.order);
    }),
    http.post(`${endpoint}/submit`, async ({ request }) => {
      api.posts.push({
        quote: request.headers.get("Order-Price-Quote"),
        body: await request.text(),
      });
      const answer = api.answers.shift();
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

function refusal(
  status: number,
  type: string,
  extra: Record<string, unknown> = {},
  headers?: Record<string, string>,
) {
  return () =>
    HttpResponse.json(
      { type: `${problem}${type}`, title: "Problem", status, ...extra },
      { status, headers },
    );
}

function open() {
  renderPortal("SELLER", `/pedidos/${id}`);
  return userEvent.setup();
}

const send = () => screen.findByRole("button", { name: "Enviar ao ERP" });
const box = () => screen.findByRole("checkbox", { name: label });
const sent = () => screen.findByText("Enviado ao ERP · nº 70001");

/** Present and taking clicks: neither unavailable nor waiting. */
async function usable(button: Promise<HTMLElement>) {
  const found = await button;
  await waitFor(() => {
    expect(found).not.toHaveAttribute("aria-disabled", "true");
    expect(found).not.toHaveAttribute("aria-busy", "true");
  });
  return found;
}

afterEach(() => sessionStorage.clear());

describe("review confirmation before sending", () => {
  it("T05 sends a metre item only after the box is ticked", async () => {
    const api = serve();
    const user = open();
    const checkbox = await box();
    const button = await send();

    expect(checkbox).not.toBeChecked();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(reason);
    await user.click(button);
    expect(api.posts).toEqual([]);

    await user.click(checkbox);
    await user.click(await usable(send()));

    expect(await sent()).toBeInTheDocument();
    expect(api.posts).toHaveLength(1);
    expect(JSON.parse(api.posts[0].body)).toEqual({ reviewConfirmed: true });
  });

  it("T06 asks for the box when the only odd line was not found", async () => {
    const api = serve(unit, [notFoundLine]);
    const user = open();

    await user.click(await box());
    await user.click(await usable(send()));

    expect(await sent()).toBeInTheDocument();
    expect(JSON.parse(api.posts[0].body)).toEqual({ reviewConfirmed: true });
  });

  it("T06 shows no box and sends no body with nothing to review", async () => {
    const api = serve(unit);
    const user = open();

    await user.click(await usable(send()));

    expect(await sent()).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(api.posts).toEqual([{ quote: null, body: "" }]);
  });

  it("T07 shows the box when the server asks for the review", async () => {
    const api = serve(unit);
    api.answers.push(refusal(422, "order-review-required"));
    const user = open();

    await user.click(await usable(send()));

    expect(
      await screen.findByText(
        "Confira as linhas marcadas para revisão antes de enviar.",
      ),
    ).toBeInTheDocument();
    const checkbox = await box();
    expect(checkbox).not.toBeChecked();
    expect(await send()).toHaveAttribute("aria-disabled", "true");
    expect(api.posts).toHaveLength(1);

    await user.click(checkbox);
    await user.click(await usable(send()));

    expect(await sent()).toBeInTheDocument();
    expect(api.posts).toHaveLength(2);
    expect(JSON.parse(api.posts[1].body)).toEqual({ reviewConfirmed: true });
  });

  it("T08 confirms changed prices with the review and the quote", async () => {
    const api = serve();
    api.answers.push(
      refusal(
        409,
        "order-prices-changed",
        {
          items: [
            {
              productCode: "P00012",
              oldUnitPriceCents: 1890,
              newUnitPriceCents: 1940,
            },
          ],
          newTotalCents: 77_600,
        },
        { "Order-Price-Quote": "quote-1" },
      ),
    );
    const user = open();
    await user.click(await box());
    await user.click(await usable(send()));
    const confirm = () =>
      screen.findByRole("button", { name: "Confirmar preços e enviar" });
    await usable(confirm());

    // Unticking takes the confirmation of the new prices away too.
    await user.click(await box());
    expect(await confirm()).toHaveAttribute("aria-disabled", "true");
    await user.click(await box());
    await user.click(await usable(confirm()));

    expect(await sent()).toBeInTheDocument();
    expect(api.posts).toHaveLength(2);
    expect(api.posts[1].quote).toBe("quote-1");
    expect(JSON.parse(api.posts[1].body)).toEqual({
      confirmPrices: true,
      reviewConfirmed: true,
    });
  });

  it("T09 clears the tick when the items change", async () => {
    const api = serve();
    const user = open();
    await user.click(await box());
    await usable(send());

    const quantity = screen.getByRole("spinbutton", {
      name: "Quantidade de P00012",
    });
    await user.clear(quantity);
    await user.type(quantity, "5");
    await user.tab();

    await waitFor(async () => expect(await box()).not.toBeChecked());
    expect(await send()).toHaveAttribute("aria-disabled", "true");
    expect(api.posts).toEqual([]);
  });
});
