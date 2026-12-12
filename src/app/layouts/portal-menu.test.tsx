import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { PortalMenu } from "./portal-menu";

function renderMenu(path: string, state?: unknown) {
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <PortalMenu
            user={{ id: "u1", email: "v@example.test", role: "SELLER" }}
            onSignOut={() => {}}
            signingOut={false}
          />
        ),
      },
    ],
    { initialEntries: [{ pathname: path, state }] },
  );
  render(<RouterProvider router={router} />);
}

function current() {
  return screen
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);
}

describe("portal menu on a customer record", () => {
  it("keeps the risk list current when the record came from it", () => {
    renderMenu("/clientes/C1/historico", { from: "risk" });
    expect(current()).toEqual(["Clientes em risco"]);
  });

  it("keeps the overdue list current when the record came from it", () => {
    renderMenu("/clientes/C1/historico", { from: "overdue" });
    expect(current()).toEqual(["Clientes em atraso"]);
  });

  it("marks Clientes when the record came from the customer list", () => {
    renderMenu("/clientes/C1", { from: "customer" });
    expect(current()).toEqual(["Clientes"]);
  });
});
