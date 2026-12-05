import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusChip } from "./status-chip";

describe("StatusChip", () => {
  it.each([
    ["ok", "Ativo", "✓"],
    ["warn", "Bloqueado", "!"],
    ["bad", "Inativo", "×"],
  ] as const)(
    "shows the %s tone with its label and a glyph",
    (tone, label, symbol) => {
      const { container } = render(<StatusChip tone={tone} label={label} />);

      expect(screen.getByText(label)).toBeVisible();
      const glyph = container.querySelector('[aria-hidden="true"]');
      expect(glyph).toBeInTheDocument();
      expect(glyph).toHaveTextContent(symbol);
      expect(glyph).toBeVisible();
    },
  );

  it("shows the neutral tone with a visible label and a decorative dot", () => {
    const { container } = render(
      <StatusChip tone="neutral" label="Rascunho" />,
    );

    expect(screen.getByText("Rascunho").parentElement).toHaveClass(
      "bg-surface-alt",
      "text-ink",
    );
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent(
      "•",
    );
  });

  it("distinguishes all tones by glyph as well as label", () => {
    const { container } = render(
      <>
        <StatusChip tone="ok" label="Ativo" />
        <StatusChip tone="warn" label="Bloqueado" />
        <StatusChip tone="bad" label="Inativo" />
      </>,
    );

    const glyphs = Array.from(
      container.querySelectorAll('[aria-hidden="true"]'),
      (element) => element.textContent?.trim(),
    );
    expect(glyphs).toHaveLength(3);
    expect(glyphs.every((glyph) => Boolean(glyph))).toBe(true);
    expect(new Set(glyphs).size).toBe(3);
  });
});
