import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  customerListItemFixture,
  customerRecordFixture,
} from "@/features/customer-lookup/__tests__/customer-fixtures";
import {
  forwardedListItem,
  forwardsUrl,
  orderResult,
  triageList,
  triageUrl,
} from "@/features/document-triage/__tests__/triage-fixtures";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen } from "@/shared/testing/portal-shell";

import { apiOrigin, main, renderPortal } from "../testing/portal-harness";

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      VITE_CUSTOMER_LOOKUP_SOURCE: "api",
      VITE_ORDERS_SOURCE: "api",
      VITE_TRIAGE_SOURCE: "api",
    },
  };
});

// Markup that would run a script if any screen inserted API text as HTML. jsdom
// never fires onerror, so each test looks for the literal text and the element.
const payload = "<img src=x onerror=alert(1)>";
const fileName = `${payload}.pdf`;

const orderId = "0f104afd-213b-4d73-a857-d24f8c047f7a";

beforeEach(keepPortalMenuOpen);
afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

function serve(url: string, body: JsonBodyType) {
  server.use(http.get(url, () => HttpResponse.json(body)));
}

function expectNoInjectedElement() {
  expect(document.querySelector('img[src="x"]')).toBeNull();
}

describe("markup received from the API", () => {
  it("is text in the recent customers list", async () => {
    serve(`${apiOrigin}/api/v1/customers/recent`, {
      customers: [{ ...customerListItemFixture(), companyName: payload }],
    });
    renderPortal("MANAGER", "/clientes");

    expect(await main().findByText(payload)).toBeInTheDocument();
    expectNoInjectedElement();
  });

  it("is text in the customer record heading", async () => {
    serve(`${apiOrigin}/api/v1/customers/EX-C-9001`, {
      ...customerRecordFixture(),
      companyName: payload,
    });
    renderPortal("MANAGER", "/clientes/EX-C-9001");

    expect(
      await main().findByRole("heading", { level: 1, name: payload }),
    ).toBeInTheDocument();
    expectNoInjectedElement();
  });

  it("is text in an order's customer name and history note", async () => {
    serve(`${apiOrigin}/api/v1/orders/${orderId}`, {
      id: orderId,
      status: "AWAITING_FINANCE",
      customer: { code: "C0007", companyName: payload },
      items: [],
      totalCents: 2_680_000,
      credit: { availableCents: 2_500_000, exceedsCents: 180_000 },
      history: [
        {
          fromStatus: "CREDIT_BLOCKED",
          toStatus: "AWAITING_FINANCE",
          changedBy: { name: "Patrícia", role: "SELLER" },
          changedAt: "2026-12-04T11:00:00-03:00",
          note: payload,
        },
      ],
      submissionEnabled: true,
    });
    renderPortal("MANAGER", `/pedidos/${orderId}`);

    // The name shares its paragraph with the customer code.
    expect(await main().findByText(`${payload} ·`)).toBeInTheDocument();
    expect(main().getByText(`Observação: ${payload}`)).toBeInTheDocument();
    expectNoInjectedElement();
  });

  it("is text in a finance queue row", async () => {
    serve(`${apiOrigin}/api/v1/finance-queue`, {
      orders: [
        {
          id: orderId,
          customer: { code: "C0007", companyName: payload },
          seller: "Patrícia Lins",
          totalCents: 2_680_000,
          availableCents: 2_500_000,
          exceedsCents: 180_000,
          creditLimitCents: 10_000_000,
          exceedsBasisPoints: 180,
          withinApprovalCeiling: true,
          justification: payload,
          forwardedAt: "2026-12-06T10:00:00.000Z",
        },
      ],
    });
    renderPortal("MANAGER", "/fila-do-financeiro");

    // The customer name and the justification.
    expect(await main().findAllByText(payload)).toHaveLength(2);
    expectNoInjectedElement();
  });

  it("is text in the triage list", async () => {
    serve(triageUrl, {
      ...triageList,
      items: [{ ...triageList.items[0], fileName }],
    });
    renderPortal("SELLER", "/triagem");

    expect(await main().findByText(fileName)).toBeInTheDocument();
    expectNoInjectedElement();
  });

  it("is text in a triage result's file name and observations", async () => {
    serve(`${triageUrl}/${orderResult.id}`, {
      ...orderResult,
      fileName,
      observations: [payload],
    });
    renderPortal("SELLER", `/triagem/${orderResult.id}`);

    expect(await main().findByText(fileName)).toBeInTheDocument();
    expect(main().getByText(payload)).toBeInTheDocument();
    expectNoInjectedElement();
  });

  it("is text in a forwarded document's file name", async () => {
    serve(forwardsUrl, {
      items: [{ ...forwardedListItem, fileName }],
      page: 1,
      totalPages: 1,
    });
    renderPortal("FINANCE", "/documentos-encaminhados");

    expect(await main().findByText(fileName)).toBeInTheDocument();
    expectNoInjectedElement();
  });
});
