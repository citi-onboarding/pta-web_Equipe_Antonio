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
  it.each(allTones)(
    "shows the %s tone with its label and a glyph",
    (tone, label) => {
      const { container } = render(<StatusChip tone={tone} label={label} />);

      expect(screen.getByText(label)).toBeVisible();
      const glyph = container.querySelector('[aria-hidden="true"]');
      expect(glyph).toBeInTheDocument();
      expect(glyph?.textContent?.trim()).not.toBe("");
      expect(glyph).toBeVisible();
    },
  );

  it("distinguishes all tones by glyph as well as label", () => {
    const { container } = render(
      <>
        {allTones.map(([tone, label]) => (
          <StatusChip key={tone} tone={tone} label={label} />
        ))}
      </>,
    );

    const glyphs = Array.from(
      container.querySelectorAll('[aria-hidden="true"]'),
      (element) => element.textContent?.trim(),
    );
    expect(glyphs).toHaveLength(4);
    expect(glyphs.every((glyph) => Boolean(glyph))).toBe(true);
    expect(new Set(glyphs).size).toBe(4);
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
        .filter((name) => /^(bg|text)-(ok|warn|bad|surface|ink)/.test(name))
        .sort()
        .join(" "),
    );
    expect(colors).toEqual([
      "bg-ok-bg text-ok",
      "bg-warn-bg text-warn",
      "bg-bad-bg text-bad",
      "bg-surface-alt text-ink-muted",
    ]);
  });
});
