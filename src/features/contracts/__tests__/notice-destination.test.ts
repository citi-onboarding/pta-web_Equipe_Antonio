import { describe, expect, it } from "vitest";

import { noticeDestination } from "../lib/notice-destination";

describe("noticeDestination", () => {
  it.each([
    "https://x.test",
    "//x.test",
    "javascript:alert(1)",
    "/clientes/..",
    "/pedidos/1",
    "/clientes/a/b",
    "/clientes/a?next=/contratos",
    "/clientes/a#fragment",
    "/clientes/a\\b",
  ])("rejects unsafe destination %s", (link) => {
    expect(noticeDestination(link, "MANAGER")).toBeNull();
    expect(noticeDestination(link, "SELLER")).toBeNull();
  });

  it("keeps an encoded customer code from the notices API as a usable link", () => {
    expect(noticeDestination("/clientes/C%20A", "SELLER")).toBe(
      "/clientes/C%20A",
    );
    expect(noticeDestination("/clientes/C%2FA", "SELLER")).toBeNull();
    expect(noticeDestination("/clientes/C%5CA", "SELLER")).toBeNull();
  });
  it("allows only destinations each role may open", () => {
    expect(noticeDestination("/contratos", "MANAGER")).toBe("/contratos");
    expect(noticeDestination("/contratos", "SELLER")).toBeNull();
    expect(noticeDestination("/clientes/C-1", "SELLER")).toBe("/clientes/C-1");
    expect(noticeDestination("/clientes", "MANAGER")).toBe("/clientes");
  });
});
