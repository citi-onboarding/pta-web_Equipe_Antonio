import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { Button } from "./button";
import { Card } from "./card";
import { Drawer } from "./drawer";
import { Icon } from "./icon";
import { NavigationLink } from "./navigation-link";
import { PageHeading } from "./page-heading";
import { StatusChip } from "./status-chip";

describe("DistriLux shared visual contract", () => {
  it("uses primary and secondary semantic tokens and the display type role", () => {
    render(
      <>
        <Button variant="primary">Salvar</Button>
        <Button variant="secondary">Cancelar</Button>
      </>,
    );

    expect(screen.getByRole("button", { name: "Salvar" })).toHaveClass(
      "border-azul",
      "bg-azul",
      "text-on-azul",
      "font-display",
    );
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveClass(
      "border-line-forte",
      "text-ink",
      "font-display",
    );
  });

  it("uses a raised semantic surface for cards and a display role for headings", () => {
    render(
      <>
        <Card title="Resumo">Conteúdo</Card>
        <PageHeading title="Clientes" />
      </>,
    );

    expect(screen.getByRole("region", { name: "Resumo" })).toHaveClass(
      "bg-surface-raised",
      "border-line",
      "rounded-lg",
      "shadow-card",
    );
    expect(screen.getByRole("heading", { name: "Resumo" })).toHaveClass(
      "font-display",
      "text-lg",
      "leading-7",
      "font-bold",
    );
    expect(screen.getByRole("heading", { name: "Clientes" })).toHaveClass(
      "font-display",
    );
  });

  it.each([
    ["ok", "Ativo", "bg-ok-bg", "text-ok"],
    ["warn", "Atenção", "bg-warn-bg", "text-warn"],
    ["bad", "Bloqueado", "bg-bad-bg", "text-bad"],
  ] as const)(
    "pairs the %s status color with its background, icon and label",
    (tone, label, background, foreground) => {
      const { container } = render(<StatusChip tone={tone} label={label} />);
      const chip = screen.getByText(label).parentElement;

      expect(chip).toHaveClass(background, foreground, "font-display");
      expect(chip?.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
      expect(screen.getByText(label)).toBeVisible();
      expect(chip).not.toHaveClass("text-azul", "bg-azul");
      expect(container).toBeInTheDocument();
    },
  );

  it("uses semantic surface and display tokens in the navigation drawer", () => {
    const { container } = render(
      <Drawer title="Navegação" openLabel="Abrir menu" closeLabel="Fechar menu">
        <span>Conteúdo</span>
      </Drawer>,
    );

    expect(screen.getByRole("button", { name: "Abrir menu" })).toHaveClass(
      "border-line-forte",
      "font-display",
    );
    expect(container.querySelector("dialog")).toHaveClass(
      "bg-surface",
      "text-ink",
    );
    expect(container.querySelector("dialog h2")).toHaveClass("font-display");
    expect(container.querySelector("dialog button[type=submit]")).toHaveClass(
      "border-line-forte",
      "font-display",
    );
  });

  it("styles active navigation with semantic states and display type", () => {
    render(
      <MemoryRouter initialEntries={["/clientes"]}>
        <NavigationLink to="/clientes" icon={<Icon name="people" />}>
          Clientes
        </NavigationLink>
      </MemoryRouter>,
    );

    const link = screen.getByRole("link", { name: "Clientes" });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(link).toHaveClass(
      "font-display",
      "aria-[current=page]:bg-item-atual",
      "aria-[current=page]:text-ink",
      "aria-[current=page]:font-bold",
      "aria-[current=page]:border-l-azul",
    );
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
