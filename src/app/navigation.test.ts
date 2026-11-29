import { describe, expect, it } from "vitest";

import { authRoles } from "@/features/auth/types/session";

import {
  landingByRole,
  menuForRole,
  navigation,
  type PortalRole,
} from "./navigation";

// PRD table 4.2, page by page: each role and the destinations it may open.
// Clientes em atraso is the seller's own overdue list (S1-17, US-014, RN-08).
const pagesByRole = {
  SELLER: [
    "/clientes",
    "/pedidos",
    "/triagem",
    "/clientes-em-risco",
    "/clientes-em-atraso",
  ],
  MANAGER: [
    "/clientes",
    "/pedidos",
    "/triagem",
    "/painel",
    "/clientes-em-risco",
    "/contratos",
  ],
  FINANCE: ["/clientes", "/pedidos", "/painel", "/fila-do-financeiro"],
  ADMIN: ["/usuarios", "/carga-do-historico", "/sincronizacao"],
} satisfies Record<PortalRole, string[]>;

describe("portal roles", () => {
  it("accepts in the session contract exactly the roles that have a landing page", () => {
    expect([...authRoles].sort()).toEqual(Object.keys(landingByRole).sort());
  });

  it.each(Object.keys(pagesByRole) as PortalRole[])(
    "gives %s exactly the pages of PRD table 4.2",
    (role) => {
      expect(menuForRole(role).map((entry) => entry.path)).toEqual(
        pagesByRole[role],
      );
    },
  );

  it("places every destination in the matrix", () => {
    const matrixPaths = new Set(Object.values(pagesByRole).flat());

    expect(
      Object.values(navigation)
        .map((entry) => entry.path)
        .sort(),
    ).toEqual([...matrixPaths].sort());
  });

  it("opens each role on a page that role may see", () => {
    for (const role of Object.keys(pagesByRole) as PortalRole[]) {
      expect(pagesByRole[role]).toContain(landingByRole[role]);
    }
  });
});
