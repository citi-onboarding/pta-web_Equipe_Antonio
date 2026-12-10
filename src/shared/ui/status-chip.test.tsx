import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusChip } from "./status-chip";

const allTones = [
  ["ok", "Ativo"],
  ["warn", "Bloqueado"],
  ["bad", "Inativo"],
  ["neutral", "Vencido"],
] as const;

describe("StatusChip", () => {
  it.each([
    ["ok", "Ativo", "check"],
    ["warn", "Bloqueado", "warning"],
    ["bad", "Inativo", "alert"],
    ["neutral", "Vencido", "dot"],
  ] as const)(
    "shows the %s tone with its label and an icon",
    (tone, label, name) => {
      const { container } = render(<StatusChip tone={tone} label={label} />);

      expect(screen.getByText(label)).toBeVisible();
      expect(container).toHaveTextContent(new RegExp(`^${label}$`));
      const icons = container.querySelectorAll('svg[aria-hidden="true"]');
      expect(icons).toHaveLength(1);
      expect(icons[0]).toHaveAttribute("data-icon", name);
      expect(icons[0]).toHaveAttribute("stroke", "currentColor");
      expect(icons[0]).toBeVisible();
    },
  );

  it("shows a given icon instead of the tone's", () => {
    const { container } = render(
      <StatusChip tone="bad" label="Bloqueado por crédito" icon="lock" />,
    );

    expect(
      Array.from(container.querySelectorAll("svg"), (svg) =>
        svg.getAttribute("data-icon"),
      ),
    ).toEqual(["lock"]);
  });

  it("outlines the neutral tone in blue and writes it in the text color", () => {
    render(<StatusChip tone="neutral" label="Rascunho" />);

    expect(screen.getByText("Rascunho").parentElement).toHaveClass(
      "bg-azul-bg",
      "ring-azul/60",
      "text-ink",
    );
  });

  it("distinguishes all tones by icon as well as label", () => {
    const { container } = render(
      <>
        {allTones.map(([tone, label]) => (
          <StatusChip key={tone} tone={tone} label={label} />
        ))}
      </>,
    );

    const drawings = Array.from(
      container.querySelectorAll('[aria-hidden="true"]'),
      (element) => element.innerHTML,
    );
    expect(drawings).toHaveLength(4);
    expect(drawings.every(Boolean)).toBe(true);
    expect(new Set(drawings).size).toBe(4);
  });

  it("gives each tone its own color tokens", () => {
    const { container } = render(
      <>
        {allTones.map(([tone, label]) => (
          <StatusChip key={tone} tone={tone} label={label} />
        ))}
      </>,
    );

    const colors = Array.from(container.children, (chip) =>
      chip.className
        .split(" ")
        .filter((name) =>
          /^(bg|text)-(ok|warn|bad|surface|ink|azul)/.test(name),
        )
        .sort()
        .join(" "),
    );
    expect(colors).toEqual([
      "bg-ok-bg text-ok",
      "bg-warn-bg text-warn",
      "bg-bad-bg text-bad",
      "bg-azul-bg text-ink",
    ]);
  });
});
