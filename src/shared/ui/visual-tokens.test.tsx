import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SignInForm } from "@/features/auth/components/sign-in-form";

import { Button } from "./button";
import { Card } from "./card";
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

  it("renders the approved logo with one accessible name on sign in", () => {
    render(<SignInForm onSubmit={() => undefined} />);

    expect(
      screen.getByRole("img", { name: "DistriLux, materiais elétricos" }),
    ).toBeVisible();
  });
});
