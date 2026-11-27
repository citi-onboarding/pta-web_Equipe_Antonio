import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppProviders } from "./providers";

describe("AppProviders", () => {
  it("composes routing and server-state providers", async () => {
    render(<AppProviders />);

    expect(
      await screen.findByRole("heading", { name: "Clientes" }),
    ).toBeInTheDocument();
  });

  it("shows the local preview profile selector", async () => {
    render(<AppProviders />);

    const selector = await screen.findByRole("combobox", {
      name: "Perfil da prévia",
    });
    expect(selector).toHaveValue("SELLER");
    for (const name of ["Vendedor", "Gerente", "Financeiro", "Admin"]) {
      expect(screen.getByRole("option", { name })).toBeInTheDocument();
    }
  });
});
