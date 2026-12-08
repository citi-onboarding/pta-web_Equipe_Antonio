import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import logoPaths from "@/shared/assets/brand/logo-paths.json";

import { SignInScene } from "../components/sign-in-scene";

describe("SignInScene", () => {
  it("draws the city, the road and the truck for the eyes only", () => {
    const { container } = render(<SignInScene />);

    const drawing = container.querySelector("[data-paused]")!;
    expect(drawing).toHaveAttribute("aria-hidden", "true");
    expect(
      [...drawing.querySelectorAll("[data-layer]")].map((layer) =>
        layer.getAttribute("data-layer"),
      ),
    ).toEqual(["skyline", "city", "road", "roadside", "truck"]);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(drawing).not.toHaveTextContent(/./);
    expect(
      drawing.querySelector("a, button, [tabindex], [focusable='true']"),
    ).toBeNull();
  });

  it("paints the DistriLux logo on the truck in the colors of a light surface", () => {
    const { container } = render(<SignInScene />);

    const truck = container.querySelector('[data-layer="truck"]')!;
    const { simbolo, distri, lux } = logoPaths.distrilux.parts;
    for (const [{ d }, color] of [
      [simbolo, "fill-marca-azul"],
      [distri, "fill-marca-tinta"],
      [lux, "fill-marca-azul"],
    ] as const) {
      expect(truck.querySelector(`path[d="${d}"]`)).toHaveClass(color);
    }
  });

  it("keeps one copy of every drawing reference in the page", () => {
    const { container } = render(
      <>
        <SignInScene />
        <SignInScene />
      </>,
    );

    const ids = [...container.querySelectorAll("[id]")].map(({ id }) => id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const copy of container.querySelectorAll("use")) {
      expect(ids).toContain(copy.getAttribute("href")?.slice(1));
    }
  });

  it("pauses and resumes the animation with the pointer and the keyboard", async () => {
    const user = userEvent.setup();
    const { container } = render(<SignInScene />);
    const drawing = container.querySelector("[data-paused]");
    const control = screen.getByRole("button", { name: "Pausar animação" });
    expect(control).toHaveAttribute("type", "button");
    expect(drawing).toHaveAttribute("data-paused", "false");

    await user.click(control);
    expect(control).toHaveAccessibleName("Retomar animação");
    expect(drawing).toHaveAttribute("data-paused", "true");

    control.focus();
    await user.keyboard("{Enter}");
    expect(control).toHaveAccessibleName("Pausar animação");
    expect(drawing).toHaveAttribute("data-paused", "false");
  });

  it("offers nothing to pause when reduced motion keeps the scene still", () => {
    render(<SignInScene />);

    expect(screen.getByRole("button", { name: "Pausar animação" })).toHaveClass(
      "motion-reduce:hidden",
    );
  });
});
