import {
  expect,
  test,
  type BrowserContext,
  type Route,
} from "@playwright/test";

import { apiCorsHeaders, startSignedIn, tokenFor } from "./auth-session";
import AxeBuilder from "./axe";

const id = "7f0c3a52-2f1e-4d45-8d3b-6a4a9d7a1e01";
const customerCode = "C0041";
const company = "Obras Pitanga Ltda";
const justification = "Pedido confirmado pelo cliente.";
const creditLimitCents = 100_000;
const product = {
  code: "P00012",
  description: "Cabo de teste",
  unit: "UN",
  listPriceCents: 1_000,
};
const history = [
  {
    fromStatus: null,
    toStatus: "DRAFT",
    changedBy: { name: "Patrícia Lins", role: "SELLER" },
    changedAt: "2026-12-11T13:00:00.000Z",
    note: null,
  },
];

function customerRecord() {
  return {
    code: customerCode,
    companyName: company,
    cnpj: "12345678000190",
    city: "Recife",
    state: "PE",
    seller: "Patrícia Lins",
    status: "ATIVO",
    segment: "Construção",
    access: "FULL",
    titles: [],
    creditLimitCents,
    openCents: 100_000,
    overdueCents: 0,
    availableCents: 0,
    overdueReceivables: [],
    newOrder: { allowed: true, reasons: [] },
    asOf: "2026-12-11",
    dataAsOf: "2026-12-11T13:00:00-03:00",
  };
}

test("seller and finance decide one blocked order across two windows", async ({
  browser,
}) => {
  function deferred() {
    let release!: () => void;
    const promise = new Promise<void>((resolve) => (release = resolve));
    return { promise, release };
  }
  const submitGate = deferred();
  const approvalGate = deferred();
  const state = {
    status: "DRAFT",
    items: [] as {
      productCode: string;
      description: string;
      unit: string;
      quantity: number;
      unitPriceCents: number;
      subtotalCents: number;
      needsReview: boolean;
    }[],
    totalCents: 0,
    draftPosts: 0,
    submitPosts: 0,
    forwardPosts: 0,
    approvePosts: 0,
  };
  const contexts: BrowserContext[] = [];
  const routeApi = async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const reply = async (status: number, body: unknown) => {
      await route.fulfill({
        status,
        headers: {
          ...apiCorsHeaders(route),
          "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
          "Content-Type":
            status >= 400 ? "application/problem+json" : "application/json",
        },
        body: JSON.stringify(body),
      });
    };
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          ...apiCorsHeaders(route),
          "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
        },
      });
      return;
    }
    const role =
      path === "/api/v1/finance-queue" ||
      path === `/api/v1/orders/${id}/approve`
        ? "FINANCE"
        : "SELLER";
    expect(request.headers()["authorization"]).toBe(`Bearer ${tokenFor(role)}`);
    if (
      path === `/api/v1/customers/${customerCode}` &&
      request.method() === "GET"
    ) {
      await reply(200, customerRecord());
    } else if (path === "/api/v1/products" && request.method() === "GET") {
      await reply(200, { products: [product] });
    } else if (path === "/api/v1/orders" && request.method() === "POST") {
      state.draftPosts += 1;
      expect(request.postDataJSON()).toEqual({ customerCode });
      await reply(201, order());
    } else if (
      path === `/api/v1/orders/${id}/items` &&
      request.method() === "PUT"
    ) {
      const body = request.postDataJSON() as {
        items: { productCode: string; quantity: number }[];
      };
      expect(body).toEqual({
        items: [{ productCode: product.code, quantity: 1 }],
      });
      state.items = body.items.map((entry) => ({
        productCode: product.code,
        description: product.description,
        unit: product.unit,
        quantity: entry.quantity,
        unitPriceCents: product.listPriceCents,
        subtotalCents: entry.quantity * product.listPriceCents,
        needsReview: false,
      }));
      state.totalCents = state.items.reduce(
        (sum, entry) => sum + entry.subtotalCents,
        0,
      );
      await reply(200, order());
    } else if (
      path === `/api/v1/orders/${id}/import-lines` &&
      request.method() === "GET"
    ) {
      await reply(200, { orderId: id, lines: [], review: null });
    } else if (
      path === `/api/v1/orders/${id}/submit` &&
      request.method() === "POST"
    ) {
      state.submitPosts += 1;
      expect(request.postData()).toBeNull();
      await submitGate.promise;
      state.status = "CREDIT_BLOCKED";
      await reply(409, {
        type: "https://node-boilerplate.dev/problems/order-submit-blocked",
        title: "Order blocked",
        status: 409,
        detail: "Order exceeds available credit.",
        reasons: ["CREDIT_LIMIT"],
        credit: {
          availableCents: 0,
          totalCents: state.totalCents,
          exceedsCents: state.totalCents,
        },
      });
    } else if (
      path === `/api/v1/orders/${id}/forward` &&
      request.method() === "POST"
    ) {
      state.forwardPosts += 1;
      expect(request.postDataJSON()).toEqual({ justification });
      state.status = "AWAITING_FINANCE";
      await reply(200, { status: "AWAITING_FINANCE" });
    } else if (path === "/api/v1/finance-queue" && request.method() === "GET") {
      await reply(200, {
        orders:
          state.status === "AWAITING_FINANCE"
            ? [
                {
                  id,
                  customer: { code: customerCode, companyName: company },
                  seller: "Patrícia Lins",
                  totalCents: state.totalCents,
                  availableCents: 0,
                  exceedsCents: state.totalCents,
                  creditLimitCents,
                  exceedsBasisPoints: Math.ceil(
                    (state.totalCents * 10_000) / creditLimitCents,
                  ),
                  withinApprovalCeiling: true,
                  justification,
                  forwardedAt: "2026-12-11T13:10:00.000Z",
                },
              ]
            : [],
      });
    } else if (
      path === `/api/v1/orders/${id}/approve` &&
      request.method() === "POST"
    ) {
      state.approvePosts += 1;
      expect(request.postData()).toBeNull();
      await approvalGate.promise;
      state.status = "SENT";
      await reply(200, {
        status: "SENT",
        erpOrderNumber: 70041,
        valuesChanged: false,
      });
    } else if (path === `/api/v1/orders/${id}` && request.method() === "GET") {
      await reply(200, detail());
    } else {
      throw new Error(`Unexpected API request: ${request.method()} ${path}`);
    }
  };
  function order() {
    return {
      id,
      status: state.status,
      customer: { code: customerCode, companyName: company },
      items: state.items,
      totalCents: state.totalCents,
      credit: { availableCents: 0, exceedsCents: state.totalCents },
    };
  }
  function detail() {
    const current = order();
    return {
      ...current,
      credit: { ...current.credit, source: "synced" },
      canReturnToDraft: state.status === "CREDIT_BLOCKED",
      history,
      isOwner: true,
      submissionEnabled: true,
      erpOrderNumber: state.status === "SENT" ? 70041 : null,
    };
  }
  async function createRolePage() {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await page.route("**/api/v1/**", routeApi);
    return page;
  }
  try {
    const seller = await createRolePage();
    await startSignedIn(seller, "SELLER");
    await seller.goto(`/clientes/${customerCode}`);
    const newOrder = seller.getByRole("button", { name: "+ Novo pedido" });
    await expect(newOrder).toBeEnabled();
    await seller.context().setOffline(true);
    await newOrder.click();
    const offlineMessage = "Não foi possível criar o pedido. Tente novamente.";
    const offlineAlert = seller
      .getByRole("alert")
      .filter({ hasText: offlineMessage });
    await expect(offlineAlert).toBeVisible();
    await seller.context().setOffline(false);
    for (const { width, colorScheme } of [
      { width: 390, colorScheme: "dark" },
      { width: 1280, colorScheme: "light" },
    ] as const) {
      await seller.setViewportSize({ width, height: 900 });
      await seller.emulateMedia({ colorScheme });
      await expect(offlineAlert).toBeVisible();
      const { violations } = await new AxeBuilder({ page: seller })
        .include('[role="alert"]')
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(violations).toEqual([]);
    }
    expect(state.draftPosts).toBe(0);
    await newOrder.click();
    await seller
      .getByRole("searchbox", { name: "Buscar produto" })
      .fill("Cabo");
    await seller
      .getByRole("spinbutton", { name: "Quantidade para adicionar" })
      .fill("1");
    await seller
      .getByRole("button", { name: "Adicionar Cabo de teste" })
      .click();
    const submit = seller.getByRole("button", { name: "Enviar ao ERP" });
    await expect(submit).toBeVisible();
    await submit.dblclick();
    await expect.poll(() => state.submitPosts).toBe(1);
    submitGate.release();
    await expect(seller.getByText(/^Bloqueado por crédito/)).toBeVisible();
    expect(state.submitPosts).toBe(1);

    await seller
      .getByRole("button", { name: "Encaminhar ao financeiro" })
      .click();
    await seller
      .getByRole("textbox", { name: "Justificativa" })
      .fill(justification);
    await seller.getByRole("button", { name: /Enviar ao financeiro/ }).click();
    await expect.poll(() => state.forwardPosts).toBe(1);
    await expect(
      seller.getByRole("status").filter({
        hasText: "O financeiro vai aprovar ou recusar este pedido.",
      }),
    ).toContainText("Aguardando financeiro");

    const finance = await createRolePage();
    await startSignedIn(finance, "FINANCE");
    await finance.goto("/fila-do-financeiro");
    await expect(finance.getByRole("heading", { name: company })).toBeVisible();
    await finance
      .getByRole("button", { name: `Aprovar pedido de ${company}` })
      .dblclick();
    await finance
      .getByRole("button", { name: "Confirmar aprovação" })
      .dblclick();
    await expect.poll(() => state.approvePosts).toBe(1);
    approvalGate.release();
    await expect(
      finance.getByText(/aprovado e enviado ao ERP.*70041/),
    ).toBeVisible();

    await seller.reload();
    await expect(seller.getByText(/Enviado ao ERP.*70041/)).toBeVisible();
    expect(state).toMatchObject({
      draftPosts: 1,
      submitPosts: 1,
      forwardPosts: 1,
      approvePosts: 1,
    });
  } finally {
    submitGate.release();
    approvalGate.release();
    await Promise.all(contexts.map((context) => context.close()));
  }
});
