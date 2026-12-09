import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PageHeading } from "./page-heading";

describe("PageHeading", () => {
  it("shows only the title when nothing else is given", () => {
    const { container } = render(<PageHeading title="Clientes" />);

    const title = screen.getByRole("heading", { level: 1, name: "Clientes" });
    expect(title).toHaveClass("font-display", "font-extrabold", "text-ink");
    // The prototype's title has no line under it.
    expect(title.className).not.toMatch(/border-b/);
    expect(container.textContent).toBe("Clientes");
    expect(container.querySelectorAll("p")).toHaveLength(0);
  });

  it("shows the overline, title, subtitle and action in the prototype's order", () => {
    const { container } = render(
      <PageHeading
        eyebrow="Pedidos · atualizado em 07/12"
        title="Pedidos"
        subtitle="Acompanhe os pedidos da equipe."
        action={<button type="button">Atualizar</button>}
      />,
    );

    expect(container.textContent).toBe(
      "Pedidos · atualizado em 07/12PedidosAcompanhe os pedidos da equipe.Atualizar",
    );
    expect(screen.getByText("Pedidos · atualizado em 07/12")).toHaveClass(
      "font-display",
      "text-azul",
      "uppercase",
    );
    expect(screen.getByText("Acompanhe os pedidos da equipe.")).toHaveClass(
      "text-ink-muted",
    );
    // The overline and subtitle stay out of the title's accessible name.
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(
      "Pedidos",
    );
    expect(
      within(container).getByRole("button", { name: "Atualizar" }),
    ).toBeVisible();
  });
});
