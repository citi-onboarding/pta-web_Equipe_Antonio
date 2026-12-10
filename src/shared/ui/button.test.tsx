import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FormEvent } from "react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./button";

const variants = [
  ["primary", "md"],
  ["primary", "sm"],
  ["secondary", "md"],
  ["secondary", "sm"],
  ["success", "md"],
  ["success", "sm"],
  ["link", "md"],
] as const;

const boxed = variants.filter(([variant]) => variant !== "link");

describe("Button", () => {
  it.each(variants)(
    "activates an enabled %s button of size %s once",
    async (variant, size) => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      render(
        <Button variant={variant} size={size} onClick={onClick}>
          Tentar novamente
        </Button>,
      );

      const button = screen.getByRole("button", { name: "Tentar novamente" });
      expect(button).not.toHaveAttribute("aria-disabled", "true");
      await user.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    },
  );

  it.each(variants)(
    "keeps an unavailable %s button of size %s focusable without activating it",
    async (variant, size) => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      render(
        <>
          <Button
            variant={variant}
            size={size}
            disabled
            aria-describedby="order-reason"
            onClick={onClick}
          >
            + Novo pedido
          </Button>
          <p id="order-reason">A montagem de pedido chega na versão de 07/12</p>
        </>,
      );

      const button = screen.getByRole("button", { name: "+ Novo pedido" });
      expect(button).toHaveAttribute("aria-disabled", "true");
      expect(button).not.toBeDisabled();
      expect(button).toHaveAccessibleDescription(
        "A montagem de pedido chega na versão de 07/12",
      );
      await user.tab();
      expect(button).toHaveFocus();
      await user.keyboard("{Enter} ");
      await user.click(button);
      expect(onClick).not.toHaveBeenCalled();
    },
  );

  it.each(variants)(
    "gives an unavailable %s button of size %s no hover style",
    (variant, size) => {
      render(
        <Button variant={variant} size={size} disabled>
          + Novo pedido
        </Button>,
      );

      expect(screen.getByRole("button").className).not.toContain("hover:");
    },
  );

  it.each(boxed)(
    "draws an unavailable %s button of size %s in the muted style, not its own colors",
    (variant, size) => {
      render(
        <Button variant={variant} size={size} disabled>
          + Novo pedido
        </Button>,
      );

      const button = screen.getByRole("button");
      expect(button).toHaveClass(
        "bg-surface-alt",
        "text-ink-muted",
        "border-line",
        "cursor-not-allowed",
      );
      expect(button).not.toHaveClass("bg-azul");
      expect(button).not.toHaveClass("text-on-azul");
      expect(button).not.toHaveClass("opacity-50");
    },
  );

  it("keeps the primary colors on an available button", () => {
    render(<Button>+ Novo pedido</Button>);

    expect(screen.getByRole("button")).toHaveClass("bg-azul", "text-on-azul");
    expect(screen.getByRole("button")).not.toHaveClass("bg-surface-alt");
  });

  it("glows only as an available primary action", () => {
    const { rerender } = render(<Button>+ Novo pedido</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveClass("ui-glow");

    rerender(<Button busy>+ Novo pedido</Button>);
    expect(button).toHaveClass("ui-glow");
    rerender(<Button disabled>+ Novo pedido</Button>);
    expect(button).not.toHaveClass("ui-glow");
    rerender(<Button variant="secondary">+ Novo pedido</Button>);
    expect(button).not.toHaveClass("ui-glow");
    rerender(<Button variant="success">+ Novo pedido</Button>);
    expect(button).not.toHaveClass("ui-glow");
  });

  it("draws a link-like action as text, also while unavailable", () => {
    const { rerender } = render(<Button variant="link">Baixar PDF</Button>);
    const button = screen.getByRole("button", { name: "Baixar PDF" });
    expect(button).toHaveClass("text-azul", "underline");
    expect(button.className).not.toMatch(/\bbg-|\bborder\b/);

    rerender(
      <Button variant="link" disabled>
        Baixar PDF
      </Button>,
    );
    expect(button).toHaveClass("text-ink-muted", "cursor-not-allowed");
    expect(button).not.toHaveClass("text-azul");
    expect(button.className).not.toMatch(/\bbg-|\bborder\b/);
  });

  it("draws a done action in the success tone", () => {
    render(<Button variant="success">Adicionado ✓</Button>);

    expect(screen.getByRole("button")).toHaveClass(
      "border-ok",
      "bg-ok-bg",
      "text-ok",
    );
  });

  it("does not submit a form when an unavailable action is activated", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button disabled>+ Novo pedido</Button>
      </form>,
    );

    await user.tab();
    await user.keyboard("{Enter} ");
    await user.click(screen.getByRole("button", { name: "+ Novo pedido" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("ignores clicks while busy and keeps its own look", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="success" busy onClick={onClick}>
        Adicionado
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Adicionado" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(button).toHaveClass("bg-ok-bg", "text-ok", "cursor-progress");
    expect(button).not.toHaveClass("bg-surface-alt", "hover:border-ink");
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter} ");
    expect(onClick).not.toHaveBeenCalled();

    rerender(
      <Button variant="success" onClick={onClick}>
        Adicionado
      </Button>,
    );
    expect(button).not.toHaveAttribute("aria-busy");
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("looks unavailable when both busy and unavailable", () => {
    render(
      <Button busy disabled>
        Remover item
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Remover item" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("aria-busy");
    expect(button).toHaveClass("bg-surface-alt", "text-ink-muted");
  });
});
