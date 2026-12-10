import { describe, expect, it } from "vitest";

import { authRoles } from "@/features/auth/types/session";

import {
  landingByRole,
  menuForRole,
  navigation,
  type PortalRole,
} from "./navigation";

// Each role and the destinations it may open, from two PRD tables: 4.2 says
// what each role may do and 10.1 says which roles use each screen. Table 4.2
// lists no pages; the seller's /clientes-em-risco comes from table 10.1
// ("Gerente e vendedor (só a carteira)") and US-028. /clientes-em-atraso is the
// seller's own overdue list (S1-17, US-014, RN-08).
const pagesByRole = {
  SELLER: [
    "/clientes",
    "/pedidos",
    "/triagem",
    "/documentos-encaminhados",
    "/clientes-em-risco",
    "/clientes-em-atraso",
  ],
  MANAGER: [
    "/painel",
    "/metricas",
    "/pedidos",
    "/clientes",
    "/clientes-em-risco",
    "/triagem",
    "/documentos-encaminhados",
    "/contratos",
    "/fila-do-financeiro",
  ],
  FINANCE: [
    "/clientes",
    "/pedidos",
    "/painel",
    "/fila-do-financeiro",
    "/documentos-encaminhados",
  ],
  ADMIN: ["/usuarios", "/carga-do-historico", "/sincronizacao"],
} satisfies Record<PortalRole, string[]>;

describe("portal roles", () => {
  it("accepts in the session contract exactly the roles that have a landing page", () => {
    expect([...authRoles].sort()).toEqual(Object.keys(landingByRole).sort());
  });

  it.each(Object.keys(pagesByRole) as PortalRole[])(
    "gives %s exactly the pages of PRD tables 4.2 and 10.1, in the prototype's order",
    (role) => {
      expect(menuForRole(role).map((entry) => entry.path)).toEqual(
        pagesByRole[role],
      );
    },
  );

  // The menu also decides which pages a role may open.
  it.each(Object.keys(pagesByRole) as PortalRole[])(
    "lists in the menu of %s every destination its permissions allow",
    (role) => {
      const allowed = Object.values(navigation)
        .filter((entry) => (entry.roles as readonly string[]).includes(role))
        .map((entry) => entry.path);

      expect(
        menuForRole(role)
          .map((entry) => entry.path)
          .sort(),
      ).toEqual(allowed.sort());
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
