import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SectionHeading } from "./section-heading";

describe("SectionHeading", () => {
  it("names its section with a level-2 heading and draws a decorative line", () => {
    const { container } = render(
      <section aria-labelledby="past">
        <SectionHeading id="past" title="Triagens anteriores" />
      </section>,
    );

    const heading = screen.getByRole("heading", {
      level: 2,
      name: "Triagens anteriores",
    });
    expect(heading).toHaveClass("font-display", "text-ink");
    expect(
      screen.getByRole("region", { name: "Triagens anteriores" }),
    ).toContainElement(heading);
    expect(container.querySelector(".ui-heading-line")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });
});
